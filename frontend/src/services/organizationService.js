import { apiClient } from './api';
import { listFrom } from '../utils/course';

const enc = encodeURIComponent;

export const organizationService = {
  list: (params = {}) => apiClient('/organizations', { params }).then(listFrom),
  listMine: () => apiClient('/organizations/my').then(listFrom),
  get: (id) => apiClient(`/organizations/${enc(id)}`),
  create: (data) => apiClient('/organizations', { body: data }),
  update: (id, data) => apiClient(`/organizations/${enc(id)}`, { method: 'PUT', body: data }),
  remove: (id) => apiClient(`/organizations/${enc(id)}`, { method: 'DELETE' }),
  getStats: (id) => apiClient(`/organizations/${enc(id)}/stats`),

  listMembers: (id) => apiClient(`/organizations/${enc(id)}/members`).then(listFrom),
  /** data: { email | user_id, member_role, designation } */
  addMember: (id, data) => apiClient(`/organizations/${enc(id)}/members`, { body: data }),
  updateMember: (id, memberId, data) =>
    apiClient(`/organizations/${enc(id)}/members/${enc(memberId)}`, { method: 'PUT', body: data }),
  removeMember: (id, memberId) => apiClient(`/organizations/${enc(id)}/members/${enc(memberId)}`, { method: 'DELETE' }),

  listCourses: (id) => apiClient(`/organizations/${enc(id)}/courses`).then(listFrom),
  linkCourse: (id, courseId) => apiClient(`/organizations/${enc(id)}/courses/${enc(courseId)}`, { method: 'PUT' }),
  unlinkCourse: (id, courseId) => apiClient(`/organizations/${enc(id)}/courses/${enc(courseId)}`, { method: 'DELETE' }),
};
