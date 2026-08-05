import { prisma } from '../db/prisma.js';
import { encryptSecret, decryptSecret } from './crypto.service.js';
import { refreshAccessToken } from './linkedin.service.js';

const EXPIRY_BUFFER_MS = 60_000;

// Returns a valid (decrypted) LinkedIn access token for the given user,
// transparently refreshing and persisting it if it's expired or about to expire.
export async function getValidAccessToken(userId) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });

  const expiresAt = new Date(user.accessTokenExpAt).getTime();
  if (expiresAt - Date.now() > EXPIRY_BUFFER_MS) {
    return decryptSecret(user.accessTokenEnc);
  }

  if (!user.refreshTokenEnc) {
    throw new Error('LinkedIn access token expired and no refresh token is available. Please sign in again.');
  }

  const refreshToken = decryptSecret(user.refreshTokenEnc);
  const tokenResponse = await refreshAccessToken(refreshToken);

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      accessTokenEnc: encryptSecret(tokenResponse.access_token),
      refreshTokenEnc: tokenResponse.refresh_token ? encryptSecret(tokenResponse.refresh_token) : user.refreshTokenEnc,
      accessTokenExpAt: new Date(Date.now() + tokenResponse.expires_in * 1000),
    },
  });

  return decryptSecret(updated.accessTokenEnc);
}
