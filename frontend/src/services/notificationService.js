import { apiClient } from './api';
import { listFrom } from '../utils/course';

export const NOTIFICATIONS_CHANGED = 'learnspace:notifications-changed';
const announce = () => window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED));

export const notificationService = {
  list: ({ unreadOnly = false, limit = 50, page } = {}) =>
    apiClient('/notifications', { params: { unread_only: unreadOnly || undefined, limit, page } }).then(listFrom),

  unreadCount: () => apiClient('/notifications/unread-count').then((d) => d?.unread ?? 0),

  async markAsRead(id) {
    const result = await apiClient(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
    announce();
    return result;
  },

  async markAllAsRead() {
    const result = await apiClient('/notifications/read-all', { method: 'POST' });
    announce();
    return result;
  },

  async remove(id) {
    const result = await apiClient(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
    announce();
    return result;
  },

  getPreferences: () => apiClient('/notifications/preferences'),
  updatePreferences: (preferences) => apiClient('/notifications/preferences', { method: 'PUT', body: { preferences } }),

  subscribe(callback) {
    window.addEventListener(NOTIFICATIONS_CHANGED, callback);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, callback);
  },
};

export default notificationService;
