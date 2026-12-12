/**
 * Super Admin tools, all backed by the FastAPI endpoints.
 * Course approvals live in courseService (getPendingCourses, approveCourse, ...).
 */
import { apiClient } from './api';
import { listFrom, normalizeCourse } from '../utils/course';

const enc = encodeURIComponent;

export const adminService = {
  // ------------------------------------------------------------- overview
  getOverview: () => apiClient('/admin/overview'),
  getPlatformAnalytics: (days = 30) => apiClient('/analytics/platform', { params: { days } }),
  getInstructorAnalytics: (instructorId, days = 30) =>
    apiClient('/analytics/instructor', { params: { instructor_id: instructorId, days } }),
  getCourseAnalytics: (courseId, days = 30) => apiClient(`/analytics/courses/${enc(courseId)}`, { params: { days } }),

  // -------------------------------------------------------------- courses
  async getCourses(params = {}) {
    const data = await apiClient('/courses', { params: { limit: 100, ...params } });
    return listFrom(data, 'courses').map(normalizeCourse);
  },
  deleteCourse: (id) => apiClient(`/courses/${enc(id)}`, { method: 'DELETE' }),

  // ---------------------------------------------------------------- users
  /** -> { users, total, page, limit, total_pages } */
  getUsers: (params = {}) => apiClient('/users', { params }),
  getUser: (id) => apiClient(`/users/${enc(id)}`),
  updateUser: (id, data) => apiClient(`/users/${enc(id)}`, { method: 'PUT', body: data }),
  deleteUser: (id) => apiClient(`/users/${enc(id)}`, { method: 'DELETE' }),

  // ----------------------------------------------------------- categories
  getCategories: () => apiClient('/categories').then((d) => listFrom(d, 'categories')),
  createCategory: (data) => apiClient('/categories', { body: data }),
  updateCategory: (id, data) => apiClient(`/categories/${enc(id)}`, { method: 'PUT', body: data }),
  deleteCategory: (id) => apiClient(`/categories/${enc(id)}`, { method: 'DELETE' }),

  // ------------------------------------------------------------ moderation
  getContentReports: (params = {}) => apiClient('/reports', { params }).then(listFrom),
  resolveContentReport: (id, data) => apiClient(`/reports/${enc(id)}`, { method: 'PATCH', body: data }),
  getReviews: (params = {}) => apiClient('/reviews', { params }).then(listFrom),
  moderateReview: (id, status) => apiClient(`/reviews/${enc(id)}/moderate`, { method: 'PATCH', body: { status } }),

  // ------------------------------------------------------------ audit trail
  getAuditLogs: (params = {}) => apiClient('/admin/audit-logs', { params }).then(listFrom),
  getLoginHistory: (params = {}) => apiClient('/admin/login-history', { params }).then(listFrom),

  // -------------------------------------------------------------- settings
  getSettings: (category) => apiClient('/settings', { params: { category } }).then(listFrom),
  updateSettings: (values) => apiClient('/settings', { method: 'PUT', body: { values } }),
  getSystemStatus: () => apiClient('/admin/system'),
  sendTestEmail: () => apiClient('/admin/email/test', { method: 'POST' }),
};
