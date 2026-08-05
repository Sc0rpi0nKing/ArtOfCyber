import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { publishPost } from '../services/publisher.service.js';

export const postsRouter = Router();
postsRouter.use(requireAuth);

const UPLOAD_DIR = path.resolve('uploads');
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif']);

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname) || '';
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new Error('Only JPEG, PNG, or GIF images are allowed.'));
    }
    cb(null, true);
  },
});

postsRouter.get('/', async (req, res) => {
  const posts = await prisma.post.findMany({
    where: { userId: req.session.userId },
    orderBy: { createdAt: 'desc' },
  });
  res.json(posts);
});

postsRouter.post('/', upload.single('image'), async (req, res) => {
  const { content, linkUrl, visibility, scheduledAt, publishNow } = req.body;

  if (!content || !content.trim()) {
    return res.status(400).json({ error: 'Post content is required.' });
  }

  const post = await prisma.post.create({
    data: {
      userId: req.session.userId,
      content: content.trim(),
      linkUrl: linkUrl || null,
      imagePath: req.file ? req.file.path : null,
      visibility: visibility === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC',
      status: scheduledAt ? 'SCHEDULED' : 'DRAFT',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    },
  });

  if (publishNow === 'true' || publishNow === true) {
    try {
      const published = await publishPost(post.id);
      return res.status(201).json(published);
    } catch (err) {
      return res.status(502).json({ error: `Post saved but publishing failed: ${err.message}`, post });
    }
  }

  res.status(201).json(post);
});

postsRouter.patch('/:id', async (req, res) => {
  const existing = await prisma.post.findFirst({
    where: { id: req.params.id, userId: req.session.userId },
  });
  if (!existing) return res.status(404).json({ error: 'Post not found.' });
  if (existing.status === 'PUBLISHED') {
    return res.status(400).json({ error: 'Cannot edit a post that has already been published.' });
  }

  const { content, linkUrl, visibility, scheduledAt } = req.body;
  const updated = await prisma.post.update({
    where: { id: existing.id },
    data: {
      content: content?.trim() ?? existing.content,
      linkUrl: linkUrl ?? existing.linkUrl,
      visibility: visibility ?? existing.visibility,
      scheduledAt: scheduledAt ? new Date(scheduledAt) : existing.scheduledAt,
      status: scheduledAt ? 'SCHEDULED' : existing.status,
    },
  });
  res.json(updated);
});

postsRouter.post('/:id/publish', async (req, res) => {
  const existing = await prisma.post.findFirst({
    where: { id: req.params.id, userId: req.session.userId },
  });
  if (!existing) return res.status(404).json({ error: 'Post not found.' });

  try {
    const published = await publishPost(existing.id);
    res.json(published);
  } catch (err) {
    const status = err.response?.status === 403 ? 403 : 502;
    res.status(status).json({ error: err.message });
  }
});

postsRouter.delete('/:id', async (req, res) => {
  const existing = await prisma.post.findFirst({
    where: { id: req.params.id, userId: req.session.userId },
  });
  if (!existing) return res.status(404).json({ error: 'Post not found.' });

  await prisma.post.delete({ where: { id: existing.id } });
  res.status(204).send();
});
