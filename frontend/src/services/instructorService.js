/**
 * Instructor tools: courses, curriculum (sections, lectures, quizzes, questions,
 * assignments), uploads, grading and analytics. All calls go to the FastAPI backend.
 */
import { apiClient } from './api';
import { courseService } from './courseService';
import { listFrom, normalizeCourse } from '../utils/course';

const enc = encodeURIComponent;

function upload(purpose, targetId, file, extra = {}) {
  const form = new FormData();
  form.append('purpose', purpose);
  if (targetId) form.append('target_id', targetId);
  Object.entries(extra).forEach(([k, v]) => v != null && form.append(k, v));
  form.append('file', file);
  return apiClient('/uploads', { body: form });
}
async function uploadLectureVideoDirect(lectureId, file) {
  const signed = await apiClient('/uploads/signed-upload', {
    method: 'POST',
    body: {
      purpose: 'lecture_video',
      target_id: lectureId,
      file_name: file.name,
      content_type: file.type || 'video/mp4',
    },
  });

  if (file.size > signed.max_size_mb * 1024 * 1024) {
    throw new Error(`Video exceeds the ${signed.max_size_mb} MB limit.`);
  }

  const response = await fetch(signed.upload_url, {
    method: signed.method,
    headers: {
      'Content-Type': file.type || 'video/mp4',
    },
    body: file,
  });

  if (!response.ok) {
    throw new Error('Video upload to storage failed.');
  }

  return apiClient('/uploads/confirm', {
    method: 'POST',
    body: {
      purpose: 'lecture_video',
      target_id: lectureId,
      ref: signed.ref,
      file_name: file.name,
      size: file.size,
    },
  });
}
export const instructorService = {
  // ---------------------------------------------------------------- courses
  /** All courses owned by this instructor (any status). */
  async getMyCourses(instructorId) {
    const data = await apiClient('/courses', { params: { instructor_id: instructorId, limit: 100 } });
    return listFrom(data, 'courses').map(normalizeCourse);
  },
  getCourse: (id) => courseService.getCourseById(id),
  createCourse: (data) => apiClient('/courses', { method: 'POST', body: data }).then(normalizeCourse),
  updateCourse: (id, data) => apiClient(`/courses/${enc(id)}`, { method: 'PUT', body: data }).then(normalizeCourse),
  deleteCourse: (id) => apiClient(`/courses/${enc(id)}`, { method: 'DELETE' }),
  submitForReview: (id) => apiClient(`/courses/${enc(id)}/submit`, { method: 'POST' }).then(normalizeCourse),
  reopenCourse: (id) => apiClient(`/courses/${enc(id)}/reopen`, { method: 'POST' }).then(normalizeCourse),
  getApprovalHistory: (id) => apiClient(`/courses/${enc(id)}/approval-history`).then(listFrom),
  uploadThumbnail: (courseId, file) => upload('course_thumbnail', courseId, file),
  getEnrollments: (courseId) =>
    apiClient(`/courses/${enc(courseId)}/enrollments`, { params: { limit: 100 } }).then(listFrom),

  // -------------------------------------------------------------- curriculum
  getCurriculum: (courseId) => courseService.getCurriculum(courseId, { withAssessments: true }),

  createSection: (courseId, data) => apiClient(`/courses/${enc(courseId)}/sections`, { body: data }),
  updateSection: (id, data) => apiClient(`/sections/${enc(id)}`, { method: 'PUT', body: data }),
  deleteSection: (id) => apiClient(`/sections/${enc(id)}`, { method: 'DELETE' }),

  createLecture: (sectionId, data) => apiClient(`/sections/${enc(sectionId)}/lectures`, { body: data }),
  updateLecture: (id, data) => apiClient(`/lectures/${enc(id)}`, { method: 'PUT', body: data }),
  deleteLecture: (id) => apiClient(`/lectures/${enc(id)}`, { method: 'DELETE' }),
  uploadLectureVideo: uploadLectureVideoDirect,

  createQuiz: (sectionId, data) => apiClient(`/sections/${enc(sectionId)}/quizzes`, { body: data }),
  getQuiz: (id) => apiClient(`/quizzes/${enc(id)}`),
  updateQuiz: (id, data) => apiClient(`/quizzes/${enc(id)}`, { method: 'PUT', body: data }),
  deleteQuiz: (id) => apiClient(`/quizzes/${enc(id)}`, { method: 'DELETE' }),
  addQuestion: (quizId, data) => apiClient(`/quizzes/${enc(quizId)}/questions`, { body: data }),
  updateQuestion: (quizId, questionId, data) =>
    apiClient(`/quizzes/${enc(quizId)}/questions/${enc(questionId)}`, { method: 'PUT', body: data }),
  deleteQuestion: (quizId, questionId) =>
    apiClient(`/quizzes/${enc(quizId)}/questions/${enc(questionId)}`, { method: 'DELETE' }),

  createAssignment: (sectionId, data) => apiClient(`/sections/${enc(sectionId)}/assignments`, { body: data }),
  updateAssignment: (id, data) => apiClient(`/assignments/${enc(id)}`, { method: 'PUT', body: data }),
  deleteAssignment: (id) => apiClient(`/assignments/${enc(id)}`, { method: 'DELETE' }),

  // ----------------------------------------------------------------- grading
  getSubmissions: (assignmentId) => apiClient(`/assignments/${enc(assignmentId)}/submissions`).then(listFrom),
  getSubmissionFiles: (submissionId) => apiClient(`/submissions/${enc(submissionId)}/files`).then(listFrom),
  gradeSubmission: (submissionId, grade, feedback) =>
    apiClient(`/submissions/${enc(submissionId)}/grade`, {
      method: 'PUT',
      body: { grade, feedback: feedback || null },
    }),

  // --------------------------------------------------------------- analytics
  getAnalytics: (days = 30) => apiClient('/analytics/instructor', { params: { days } }),
  getCourseAnalytics: (courseId, days = 30) => apiClient(`/analytics/courses/${enc(courseId)}`, { params: { days } }),
};
