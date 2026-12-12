
import { apiClient } from './api';
import {
  getStoredReview,
  applyCourseReview,
  applyCourseReviews,
} from '../utils/courseReviews';

export const courseService = {
  // Get all courses
  getCourses: async (params = {}) => {
    const data = await apiClient('/courses', { params });

    const list = Array.isArray(data)
      ? data
      : (data?.courses || data?.items || []);

    return applyCourseReviews(list);
  },

  // Get a single course
  getCourseById: async (id) => {
    if (!id) return null;

    const data = await apiClient(`/courses/${encodeURIComponent(id)}`);

    if (!data || typeof data !== 'object') return null;

    const review = getStoredReview(id);

    return applyCourseReview(data, review);
  },

  // Create a course
  createCourse: (data) =>
    apiClient('/courses', {
      method: 'POST',
      body: data,
    }),

  // Update a course
  updateCourse: (id, data) =>
    apiClient(`/courses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: data,
    }),

  // Delete a course
  deleteCourse: (id) =>
    apiClient(`/courses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Submit a course for approval
  submitForApproval: (id) =>
    apiClient(`/courses/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    }),

  // Reopen a course for editing
  reopenCourse: (id) =>
    apiClient(`/courses/${encodeURIComponent(id)}/reopen`, {
      method: 'POST',
    }),

  // Get course approval history
  getApprovalHistory: (id) =>
    apiClient(`/courses/${encodeURIComponent(id)}/approval-history`),

  // ==========================================
  // SUPER ADMIN: COURSE APPROVAL MANAGEMENT
  // ==========================================

  // Get courses waiting for approval
  getPendingCourses: async (params = {}) => {
    const data = await apiClient('/admin/courses/pending', { params });

    return Array.isArray(data)
      ? data
      : (data?.courses || data?.items || []);
  },

  // Approve and publish a course
  approveCourse: (id) =>
    apiClient(`/admin/courses/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    }),

  // Request changes from the instructor
  requestChanges: (id, feedback) =>
    apiClient(`/admin/courses/${encodeURIComponent(id)}/request-changes`, {
      method: 'POST',
      body: { feedback },
    }),

  // Reject a course
  rejectCourse: (id, reason) =>
    apiClient(`/admin/courses/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      body: { reason },
    }),
};
