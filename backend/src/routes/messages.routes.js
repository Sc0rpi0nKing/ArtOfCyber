import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { getValidAccessToken } from '../services/token.service.js';
import { listConversations, listMessages, sendMessage, isPermissionError } from '../services/linkedin.service.js';

export const messagesRouter = Router();
messagesRouter.use(requireAuth);

const PERMISSION_ERROR_MESSAGE =
  'LinkedIn denied access to the Messaging API. Sending and reading messages requires your app to be ' +
  'approved as a LinkedIn Marketing Developer Platform / Talent Solutions partner - this is not available ' +
  'through the standard self-serve Developer Portal. Contact your LinkedIn partner manager to request access.';

function handleLinkedInError(res, err) {
  if (isPermissionError(err)) {
    return res.status(403).json({ error: PERMISSION_ERROR_MESSAGE });
  }
  console.error('LinkedIn messaging call failed', err.response?.data ?? err);
  return res.status(502).json({ error: err.response?.data?.message ?? err.message });
}

// Pulls the latest conversations from LinkedIn and mirrors them locally, then
// returns the local view (so the UI has a persistent record even if a later
// LinkedIn call fails).
messagesRouter.get('/conversations', async (req, res) => {
  try {
    const accessToken = await getValidAccessToken(req.session.userId);
    const remoteConversations = await listConversations(accessToken);

    for (const conversation of remoteConversations) {
      const participant = conversation.participants?.[0] ?? {};
      await prisma.conversation.upsert({
        where: { linkedInConversationUrn: conversation.entityUrn },
        update: {
          participantName: participant.name ?? 'Unknown',
          participantUrn: participant.entityUrn ?? null,
          lastMessageAt: conversation.lastActivityAt ? new Date(conversation.lastActivityAt) : null,
          lastSyncedAt: new Date(),
        },
        create: {
          userId: req.session.userId,
          linkedInConversationUrn: conversation.entityUrn,
          participantName: participant.name ?? 'Unknown',
          participantUrn: participant.entityUrn ?? null,
          lastMessageAt: conversation.lastActivityAt ? new Date(conversation.lastActivityAt) : null,
          lastSyncedAt: new Date(),
        },
      });
    }
  } catch (err) {
    if (!isPermissionError(err)) {
      console.error('Failed to sync conversations from LinkedIn', err.response?.data ?? err);
    }
    // Fall through and return whatever is cached locally, with a warning.
  }

  const conversations = await prisma.conversation.findMany({
    where: { userId: req.session.userId },
    orderBy: { lastMessageAt: 'desc' },
  });
  res.json(conversations);
});

messagesRouter.get('/conversations/:id/messages', async (req, res) => {
  const conversation = await prisma.conversation.findFirst({
    where: { id: req.params.id, userId: req.session.userId },
  });
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  try {
    const accessToken = await getValidAccessToken(req.session.userId);
    const remoteMessages = await listMessages(accessToken, conversation.linkedInConversationUrn);

    for (const event of remoteMessages) {
      const body = event.eventContent?.['com.linkedin.messaging.MessageEvent']?.body;
      if (!body) continue;
      await prisma.message.upsert({
        where: { linkedInMessageUrn: event.entityUrn },
        update: {},
        create: {
          conversationId: conversation.id,
          linkedInMessageUrn: event.entityUrn,
          direction: event.from === conversation.participantUrn ? 'INBOUND' : 'OUTBOUND',
          body,
          sentAt: event.createdAt ? new Date(event.createdAt) : new Date(),
        },
      });
    }
  } catch (err) {
    if (!isPermissionError(err)) {
      console.error('Failed to sync messages from LinkedIn', err.response?.data ?? err);
    }
  }

  const messages = await prisma.message.findMany({
    where: { conversationId: conversation.id },
    orderBy: { sentAt: 'asc' },
  });
  res.json(messages);
});

// Replies within an existing conversation.
messagesRouter.post('/conversations/:id/messages', async (req, res) => {
  const { body } = req.body;
  if (!body || !body.trim()) {
    return res.status(400).json({ error: 'Message body is required.' });
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: req.params.id, userId: req.session.userId },
  });
  if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

  try {
    const accessToken = await getValidAccessToken(req.session.userId);
    const linkedInMessageUrn = await sendMessage(accessToken, {
      conversationUrn: conversation.linkedInConversationUrn,
      body: body.trim(),
    });

    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        linkedInMessageUrn,
        direction: 'OUTBOUND',
        body: body.trim(),
        status: 'SENT',
      },
    });
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { lastMessageAt: new Date() },
    });

    res.status(201).json(message);
  } catch (err) {
    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        direction: 'OUTBOUND',
        body: body.trim(),
        status: 'FAILED',
        errorMessage: isPermissionError(err) ? PERMISSION_ERROR_MESSAGE : err.message,
      },
    });
    handleLinkedInError(res, err);
  }
});

// Starts a brand-new conversation with a recipient (identified by their LinkedIn member URN).
messagesRouter.post('/conversations', async (req, res) => {
  const { recipientUrn, participantName, body } = req.body;
  if (!recipientUrn || !body?.trim()) {
    return res.status(400).json({ error: 'recipientUrn and body are required.' });
  }

  try {
    const accessToken = await getValidAccessToken(req.session.userId);
    const conversationUrn = await sendMessage(accessToken, {
      recipientUrns: [recipientUrn],
      body: body.trim(),
    });

    const conversation = await prisma.conversation.create({
      data: {
        userId: req.session.userId,
        linkedInConversationUrn: conversationUrn,
        participantName: participantName || 'Unknown',
        participantUrn: recipientUrn,
        lastMessageAt: new Date(),
        lastSyncedAt: new Date(),
        messages: {
          create: { direction: 'OUTBOUND', body: body.trim(), status: 'SENT' },
        },
      },
      include: { messages: true },
    });

    res.status(201).json(conversation);
  } catch (err) {
    handleLinkedInError(res, err);
  }
});
