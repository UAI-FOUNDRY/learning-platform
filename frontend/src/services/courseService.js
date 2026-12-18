import { apiClient } from './api';
import { listFrom, normalizeCourse } from '../utils/course';

const enc = encodeURIComponent;

export const courseService = {
  /** GET /courses -> { courses, total, page, limit, total_pages } with normalized courses. */
  async listCourses(params = {}) {
    const data = await apiClient('/courses', { params });
    const courses = listFrom(data, 'courses').map(normalizeCourse);
    return {
      courses,
      total: data?.total ?? courses.length,
      page: data?.page ?? 1,
      totalPages: data?.total_pages ?? 1,
    };
  },

  /**
   * Public catalog: published courses only, whoever is signed in.
   * (For instructors the plain list also includes their own drafts and courses in review.)
   */
  listCatalog(params = {}) {
    return this.listCourses({ ...params, status: 'published' });
  },

  async getCatalogCourses(params = {}) {
    return (await this.listCatalog(params)).courses;
  },

  /** Convenience: just the normalized course array. */
  async getCourses(params = {}) {
    return (await this.listCourses(params)).courses;
  },

  async getCourseById(id) {
    if (!id) return null;
    return normalizeCourse(await apiClient(`/courses/${enc(id)}`));
  },

  /** Sections with their lectures, quizzes and assignments, in display order. */
  async getCurriculum(courseId, { withAssessments = false } = {}) {
    const sections = listFrom(await apiClient(`/courses/${enc(courseId)}/sections`));
    return Promise.all(
      sections.map(async (section) => {
        const [lectures, quizzes, assignments] = await Promise.all([
          apiClient(`/sections/${enc(section.id)}/lectures`)
            .then(listFrom)
            .catch(() => []),
          withAssessments
            ? apiClient(`/sections/${enc(section.id)}/quizzes`)
                .then(listFrom)
                .catch(() => [])
            : [],
          withAssessments
            ? apiClient(`/sections/${enc(section.id)}/assignments`)
                .then(listFrom)
                .catch(() => [])
            : [],
        ]);
        return { ...section, lectures, quizzes, assignments };
      })
    );
  },

  getReviewSummary: (courseId) => apiClient(`/reviews/courses/${enc(courseId)}/summary`),
  getReviews: (courseId, params = {}) =>
    apiClient(`/reviews/courses/${enc(courseId)}`, { params }).then((d) => listFrom(d, 'reviews')),

  createCourse: (data) => apiClient('/courses', { method: 'POST', body: data }),
  updateCourse: (id, data) => apiClient(`/courses/${enc(id)}`, { method: 'PUT', body: data }),
  deleteCourse: (id) => apiClient(`/courses/${enc(id)}`, { method: 'DELETE' }),
  submitForApproval: (id) => apiClient(`/courses/${enc(id)}/submit`, { method: 'POST' }),
  reopenCourse: (id) => apiClient(`/courses/${enc(id)}/reopen`, { method: 'POST' }),
  getApprovalHistory: (id) => apiClient(`/courses/${enc(id)}/approval-history`).then(listFrom),

  // Super Admin approvals
  getPendingCourses: async (params = {}) =>
    listFrom(await apiClient('/admin/courses/pending', { params }), 'courses').map(normalizeCourse),
  approveCourse: (id) => apiClient(`/admin/courses/${enc(id)}/approve`, { method: 'POST' }),
  requestChanges: (id, feedback) =>
    apiClient(`/admin/courses/${enc(id)}/request-changes`, { method: 'POST', body: { feedback } }),
  rejectCourse: (id, reason) => apiClient(`/admin/courses/${enc(id)}/reject`, { method: 'POST', body: { reason } }),
};
