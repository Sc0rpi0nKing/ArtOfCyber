import 'dotenv/config';

function required(name, fallback) {
  const value = process.env[name] ?? fallback;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  sessionSecret: required('SESSION_SECRET', 'dev-only-secret-change-me'),
  tokenEncryptionKey: process.env.TOKEN_ENCRYPTION_KEY ?? '',

  linkedIn: {
    clientId: process.env.LINKEDIN_CLIENT_ID ?? '',
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET ?? '',
    redirectUri: process.env.LINKEDIN_REDIRECT_URI ?? 'http://localhost:4000/api/auth/linkedin/callback',
    apiBase: process.env.LINKEDIN_API_BASE ?? 'https://api.linkedin.com',
    apiVersion: process.env.LINKEDIN_API_VERSION ?? '202405',
  },

  isProduction: process.env.NODE_ENV === 'production',
};
