import axios from 'axios';
import { env } from '../config/env.js';

const AUTH_BASE = 'https://www.linkedin.com/oauth/v2';

// Scopes requested at login. w_member_social is required to publish posts.
// NOTE: LinkedIn does not expose messaging read/write scopes (e.g. the historical
// w_messages) through the standard self-serve Developer Portal. Sending/replying to
// LinkedIn messages via API is only possible for apps approved as a Marketing
// Developer Platform / Talent Solutions partner. The messaging functions below are
// written against LinkedIn's documented Conversations API shape so they work
// out-of-the-box *if* your app has that partnership access; otherwise LinkedIn will
// return 403 Forbidden, which the routes surface as a clear error to the UI.
export const OAUTH_SCOPES = ['openid', 'profile', 'email', 'w_member_social'];

function restClient(accessToken) {
  return axios.create({
    baseURL: env.linkedIn.apiBase,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'LinkedIn-Version': env.linkedIn.apiVersion,
      'X-Restli-Protocol-Version': '2.0.0',
      'Content-Type': 'application/json',
    },
  });
}

export function buildAuthorizationUrl(state) {
  const url = new URL(`${AUTH_BASE}/authorization`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', env.linkedIn.clientId);
  url.searchParams.set('redirect_uri', env.linkedIn.redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('scope', OAUTH_SCOPES.join(' '));
  return url.toString();
}

export async function exchangeCodeForToken(code) {
  const { data } = await axios.post(
    `${AUTH_BASE}/accessToken`,
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: env.linkedIn.redirectUri,
      client_id: env.linkedIn.clientId,
      client_secret: env.linkedIn.clientSecret,
    }),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );
  return data; // { access_token, expires_in, refresh_token?, refresh_token_expires_in?, scope }
}

export async function refreshAccessToken(refreshToken) {
  const { data } = await axios.post(
    `${AUTH_BASE}/accessToken`,
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: env.linkedIn.clientId,
      client_secret: env.linkedIn.clientSecret,
    }),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
  );
  return data;
}

export async function getUserInfo(accessToken) {
  const { data } = await axios.get('https://api.linkedin.com/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return data; // { sub, name, email, picture, ... }
}

// --- Posts API (Share on LinkedIn / Marketing content) ---

export async function registerImageUpload(accessToken, ownerUrn) {
  const client = restClient(accessToken);
  const { data } = await client.post('/rest/images?action=initializeUpload', {
    initializeUploadRequest: { owner: ownerUrn },
  });
  return data.value; // { uploadUrl, image (urn) }
}

export async function uploadImageBinary(uploadUrl, accessToken, buffer, contentType) {
  await axios.put(uploadUrl, buffer, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': contentType || 'application/octet-stream',
    },
  });
}

export async function createPost(accessToken, { authorUrn, commentary, imageUrn, imageAltText, linkUrl, visibility }) {
  const client = restClient(accessToken);

  const body = {
    author: authorUrn,
    commentary,
    visibility: visibility === 'CONNECTIONS' ? 'CONNECTIONS' : 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };

  if (imageUrn) {
    body.content = { media: { id: imageUrn, altText: imageAltText || '' } };
  } else if (linkUrl) {
    body.content = { article: { source: linkUrl } };
  }

  const response = await client.post('/rest/posts', body);
  // LinkedIn returns the created post's URN in the x-restli-id response header.
  return response.headers['x-restli-id'];
}

// --- Messaging API ---
// Requires LinkedIn Marketing Developer Platform / Talent Solutions partner access.
// A standard "Sign In with LinkedIn" + "Share on LinkedIn" app will receive 403s here
// until that partnership is granted - the routes layer surfaces this clearly.

export async function listConversations(accessToken) {
  const client = restClient(accessToken);
  const { data } = await client.get('/rest/conversations');
  return data.elements ?? [];
}

export async function listMessages(accessToken, conversationUrn) {
  const client = restClient(accessToken);
  const encoded = encodeURIComponent(conversationUrn);
  const { data } = await client.get(`/rest/conversations/${encoded}/events`);
  return data.elements ?? [];
}

export async function sendMessage(accessToken, { conversationUrn, recipientUrns, body }) {
  const client = restClient(accessToken);

  if (conversationUrn) {
    const encoded = encodeURIComponent(conversationUrn);
    const response = await client.post(`/rest/conversations/${encoded}/events`, {
      eventCreate: { value: { 'com.linkedin.messaging.MessageEvent': { body } } },
    });
    return response.headers['x-restli-id'];
  }

  const response = await client.post('/rest/conversations', {
    conversation: {
      participants: recipientUrns,
      body,
    },
  });
  return response.headers['x-restli-id'];
}

export function isPermissionError(error) {
  return axios.isAxiosError(error) && error.response?.status === 403;
}
