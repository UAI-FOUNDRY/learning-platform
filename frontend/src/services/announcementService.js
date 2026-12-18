import { apiClient } from './api';
import { listFrom } from '../utils/course';

const enc = encodeURIComponent;

export const announcementService = {
  /** Announcements I can see (course announcements for my courses plus platform-wide ones). */
  list: (params = {}) => apiClient('/announcements', { params: { limit: 100, ...params } }).then(listFrom),
  /** Instructor: audience "course" + course_id. Super Admin: also "all", "learners" or "instructors". */
  create: (data) => apiClient('/announcements', { body: data }),
  remove: (id) => apiClient(`/announcements/${enc(id)}`, { method: 'DELETE' }),
};
