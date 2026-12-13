import { apiClient } from './api';
import { listFrom } from '../utils/course';

const enc = encodeURIComponent;

export const personalizationService = {
  listTopics: () => apiClient('/personalization/topics').then(listFrom),
  createTopic: (data) => apiClient('/personalization/topics', { body: data }),
  updateTopic: (id, data) => apiClient(`/personalization/topics/${enc(id)}`, { method: 'PUT', body: data }),
  deleteTopic: (id) => apiClient(`/personalization/topics/${enc(id)}`, { method: 'DELETE' }),
  getCourseTopics: (courseId) => apiClient(`/personalization/courses/${enc(courseId)}/topics`).then(listFrom),
  setCourseTopics: (courseId, topicIds) =>
    apiClient(`/personalization/courses/${enc(courseId)}/topics`, { method: 'PUT', body: { topic_ids: topicIds } }),

  getMastery: () => apiClient('/personalization/mastery/me').then(listFrom),
  getWeakTopics: () => apiClient('/personalization/weak-topics/me').then(listFrom),

  listGoals: (status) => apiClient('/personalization/goals', { params: { status } }).then(listFrom),
  createGoal: (data) => apiClient('/personalization/goals', { body: data }),
  updateGoal: (id, data) => apiClient(`/personalization/goals/${enc(id)}`, { method: 'PUT', body: data }),
  deleteGoal: (id) => apiClient(`/personalization/goals/${enc(id)}`, { method: 'DELETE' }),

  /** Published paths; mine=true for joined ones; all=true (Super Admin) includes drafts. */
  listPaths: (params = {}) => apiClient('/personalization/paths', { params }).then(listFrom),
  getPath: (id) => apiClient(`/personalization/paths/${enc(id)}`),
  createPath: (data) => apiClient('/personalization/paths', { body: data }),
  updatePath: (id, data) => apiClient(`/personalization/paths/${enc(id)}`, { method: 'PUT', body: data }),
  deletePath: (id) => apiClient(`/personalization/paths/${enc(id)}`, { method: 'DELETE' }),
  joinPath: (id) => apiClient(`/personalization/paths/${enc(id)}/enroll`, { method: 'POST' }),
  leavePath: (id) => apiClient(`/personalization/paths/${enc(id)}/enroll`, { method: 'DELETE' }),

  getRecommendations: (refresh = false) =>
    apiClient('/recommendations/me', { params: { refresh: refresh || undefined, limit: 12 } }).then(listFrom),
  clickRecommendation: (id) => apiClient(`/recommendations/${enc(id)}/click`, { method: 'POST' }),
  dismissRecommendation: (id) => apiClient(`/recommendations/${enc(id)}/dismiss`, { method: 'POST' }),
};
