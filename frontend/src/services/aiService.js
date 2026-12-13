import { apiClient } from './api';
import { listFrom } from '../utils/course';

const enc = encodeURIComponent;

export const aiService = {
  /** { enabled, provider, daily_limit, used_today, reason } */
  getStatus: () => apiClient('/ai/status'),
  listConversations: (params = {}) => apiClient('/ai/conversations', { params }).then(listFrom),
  getConversation: (id) => apiClient(`/ai/conversations/${enc(id)}`),
  createConversation: (data = {}) => apiClient('/ai/conversations', { body: data }),
  deleteConversation: (id) => apiClient(`/ai/conversations/${enc(id)}`, { method: 'DELETE' }),
  /** Returns { user_message, assistant_message, messages_left_today }. */
  sendMessage: (id, content) => apiClient(`/ai/conversations/${enc(id)}/messages`, { body: { content } }),
};
