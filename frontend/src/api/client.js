const BASE_URL = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    credentials: 'include',
    headers: options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
    ...options,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error || `Request failed with status ${response.status}`);
  }
  return data;
}

export const api = {
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  listPosts: () => request('/posts'),
  createPost: (formData) => request('/posts', { method: 'POST', body: formData }),
  updatePost: (id, body) => request(`/posts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  publishPost: (id) => request(`/posts/${id}/publish`, { method: 'POST' }),
  deletePost: (id) => request(`/posts/${id}`, { method: 'DELETE' }),

  listConversations: () => request('/messages/conversations'),
  listMessages: (conversationId) => request(`/messages/conversations/${conversationId}/messages`),
  replyToConversation: (conversationId, body) =>
    request(`/messages/conversations/${conversationId}/messages`, { method: 'POST', body: JSON.stringify({ body }) }),
  startConversation: (payload) => request('/messages/conversations', { method: 'POST', body: JSON.stringify(payload) }),
};
