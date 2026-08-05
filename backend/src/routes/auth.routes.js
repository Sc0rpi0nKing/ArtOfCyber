import { Router } from 'express';
import crypto from 'node:crypto';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { encryptSecret } from '../services/crypto.service.js';
import { buildAuthorizationUrl, exchangeCodeForToken, getUserInfo } from '../services/linkedin.service.js';
import { requireAuth } from '../middleware/requireAuth.js';

export const authRouter = Router();

authRouter.get('/linkedin', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(buildAuthorizationUrl(state));
});

authRouter.get('/linkedin/callback', async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;

  if (error) {
    return res.redirect(`${env.frontendUrl}/login?error=${encodeURIComponent(errorDescription || error)}`);
  }

  if (!state || state !== req.session.oauthState) {
    return res.redirect(`${env.frontendUrl}/login?error=${encodeURIComponent('Invalid OAuth state')}`);
  }
  delete req.session.oauthState;

  try {
    const tokenResponse = await exchangeCodeForToken(code);
    const profile = await getUserInfo(tokenResponse.access_token);

    const user = await prisma.user.upsert({
      where: { linkedInSub: profile.sub },
      update: {
        name: profile.name,
        email: profile.email,
        profileImageUrl: profile.picture,
        accessTokenEnc: encryptSecret(tokenResponse.access_token),
        refreshTokenEnc: tokenResponse.refresh_token ? encryptSecret(tokenResponse.refresh_token) : null,
        accessTokenExpAt: new Date(Date.now() + tokenResponse.expires_in * 1000),
      },
      create: {
        linkedInSub: profile.sub,
        name: profile.name,
        email: profile.email,
        profileImageUrl: profile.picture,
        accessTokenEnc: encryptSecret(tokenResponse.access_token),
        refreshTokenEnc: tokenResponse.refresh_token ? encryptSecret(tokenResponse.refresh_token) : null,
        accessTokenExpAt: new Date(Date.now() + tokenResponse.expires_in * 1000),
      },
    });

    req.session.userId = user.id;
    res.redirect(`${env.frontendUrl}/dashboard`);
  } catch (err) {
    console.error('LinkedIn OAuth callback failed', err.response?.data ?? err);
    res.redirect(`${env.frontendUrl}/login?error=${encodeURIComponent('LinkedIn sign-in failed')}`);
  }
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.session.userId } });
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    profileImageUrl: user.profileImageUrl,
  });
});

authRouter.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ ok: true });
  });
});
