import { apiClient } from './api';
import { listFrom } from '../utils/course';

const enc = encodeURIComponent;

export const codingService = {
  /** { runner, available, languages, enabled_in_settings } */
  getRunner: () => apiClient('/coding/runner'),

  listExercises: (courseId) => apiClient(`/coding/courses/${enc(courseId)}/exercises`).then(listFrom),
  getExercise: (id) => apiClient(`/coding/exercises/${enc(id)}`),
  createExercise: (courseId, data) => apiClient(`/coding/courses/${enc(courseId)}/exercises`, { body: data }),
  updateExercise: (id, data) => apiClient(`/coding/exercises/${enc(id)}`, { method: 'PUT', body: data }),
  deleteExercise: (id) => apiClient(`/coding/exercises/${enc(id)}`, { method: 'DELETE' }),
  getStats: (id) => apiClient(`/coding/exercises/${enc(id)}/stats`),
  getHint: (id, number) => apiClient(`/coding/exercises/${enc(id)}/hints/${enc(number)}`),

  listTestCases: (id) => apiClient(`/coding/exercises/${enc(id)}/test-cases`).then(listFrom),
  createTestCase: (id, data) => apiClient(`/coding/exercises/${enc(id)}/test-cases`, { body: data }),
  updateTestCase: (id, caseId, data) =>
    apiClient(`/coding/exercises/${enc(id)}/test-cases/${enc(caseId)}`, { method: 'PUT', body: data }),
  deleteTestCase: (id, caseId) =>
    apiClient(`/coding/exercises/${enc(id)}/test-cases/${enc(caseId)}`, { method: 'DELETE' }),

  getDraft: (id) => apiClient(`/coding/exercises/${enc(id)}/draft`),
  saveDraft: (id, sourceCode, language) =>
    apiClient(`/coding/exercises/${enc(id)}/draft`, { method: 'PUT', body: { source_code: sourceCode, language } }),
  run: (id, sourceCode, customInput, language) =>
    apiClient(`/coding/exercises/${enc(id)}/run`, {
      body: { source_code: sourceCode, custom_input: customInput, language },
    }),
  submit: (id, sourceCode, language) =>
    apiClient(`/coding/exercises/${enc(id)}/submit`, { body: { source_code: sourceCode, language } }),
  listSubmissions: (id) => apiClient(`/coding/exercises/${enc(id)}/submissions`).then(listFrom),
  getSubmission: (submissionId) => apiClient(`/coding/submissions/${enc(submissionId)}`),
};
