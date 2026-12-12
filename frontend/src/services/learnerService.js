/**
 * Everything a learner does, backed by the FastAPI endpoints:
 * enrollments, progress, curriculum, notes, quizzes, assignments,
 * certificates, wishlist, gamification and the profile.
 */
import { apiClient, apiBlob } from './api';
import { courseService } from './courseService';
import { listFrom, normalizeCourse } from '../utils/course';
import { timeOf } from '../utils/formatDate';

const enc = encodeURIComponent;
const safe = (promise, fallback) => promise.catch(() => fallback);

/** Combines an enrollment (with its course) and that course's progress summary. */
function toLearnerCourse(enrollment, progress) {
  const course = normalizeCourse(enrollment.course) || { id: enrollment.course_id, title: 'Course' };
  const percent = Math.round(progress?.completion_percentage ?? 0);
  return {
    ...course,
    enrollmentId: enrollment.id,
    enrollmentStatus: enrollment.status,
    enrolledAt: enrollment.enrolled_at,
    lastAccessedAt: enrollment.last_accessed_at || enrollment.enrolled_at,
    progressPercent: percent,
    completedLectures: progress?.completed_lectures ?? 0,
    totalLectures: progress?.total_lectures ?? 0,
    nextLectureId: progress?.next_lecture_id || enrollment.last_lecture_id || null,
    isCompleted: Boolean(progress?.is_completed) || enrollment.status === 'COMPLETED',
  };
}

export const learnerService = {
  // ---------------------------------------------------------------- courses
  /** Enrolled courses with progress, most recently used first. */
  async getMyCourses() {
    const [enrollments, overview] = await Promise.all([
      apiClient('/enrollments/my', { params: { limit: 100 } }).then(listFrom),
      safe(apiClient('/progress/my'), { courses: [] }),
    ]);
    const progressByCourse = new Map((overview?.courses || []).map((p) => [p.course_id, p]));
    return enrollments
      .filter((e) => e.status !== 'DROPPED' && e.status !== 'CANCELLED')
      .map((e) => toLearnerCourse(e, progressByCourse.get(e.course_id)))
      .sort((a, b) => timeOf(b.lastAccessedAt) - timeOf(a.lastAccessedAt));
  },

  async isEnrolled(courseId) {
    try {
      const courses = await this.getMyCourses();
      return courses.some((c) => String(c.id) === String(courseId));
    } catch {
      return false;
    }
  },

  enroll: (courseId) => apiClient(`/courses/${enc(courseId)}/enroll`, { method: 'POST' }),
  unenroll: (enrollmentId) => apiClient(`/enrollments/${enc(enrollmentId)}`, { method: 'DELETE' }),

  /** Everything the course player needs in one call. */
  async getCoursePlayerData(courseId) {
    const [course, curriculum, progress] = await Promise.all([
      courseService.getCourseById(courseId),
      courseService.getCurriculum(courseId, { withAssessments: true }),
      safe(apiClient(`/progress/${enc(courseId)}`), null),
    ]);
    return { course, curriculum, progress };
  },

  getCourseProgress: (courseId) => apiClient(`/progress/${enc(courseId)}`),

  /** Mark a lecture complete/incomplete. */
  setLectureCompleted: (lectureId, isCompleted = true) =>
    apiClient(`/progress/lectures/${enc(lectureId)}`, { method: 'POST', body: { is_completed: isCompleted } }),

  /** Save the video position so the learner can resume later. */
  saveLecturePosition: (lectureId, seconds) =>
    apiClient(`/progress/lectures/${enc(lectureId)}`, {
      method: 'POST',
      body: { last_position_seconds: Math.max(0, Math.floor(seconds || 0)) },
    }),

  // ------------------------------------------------------------------ notes
  getNotes: (params = {}) => apiClient('/learning/notes', { params }).then(listFrom),
  addNote: (lectureId, content, timestampSeconds) =>
    apiClient(`/learning/lectures/${enc(lectureId)}/notes`, {
      body: { content, timestamp_seconds: timestampSeconds ?? null },
    }),
  updateNote: (noteId, content) => apiClient(`/learning/notes/${enc(noteId)}`, { method: 'PUT', body: { content } }),
  deleteNote: (noteId) => apiClient(`/learning/notes/${enc(noteId)}`, { method: 'DELETE' }),

  // ---------------------------------------------------------------- quizzes
  /** Learners get the quiz without the correct answers. */
  getQuiz: (quizId) => apiClient(`/quizzes/${enc(quizId)}`),
  getQuizAttempts: (quizId) => apiClient(`/quizzes/${enc(quizId)}/attempts`).then(listFrom),
  /** answers: { [questionId]: selectedOption } */
  submitQuiz: (quizId, answers) =>
    apiClient(`/quizzes/${enc(quizId)}/attempt`, {
      body: {
        answers: Object.entries(answers).map(([question_id, selected_option]) => ({ question_id, selected_option })),
      },
    }),

  // ------------------------------------------------------------ assignments
  /** Includes `my_submission` for learners. */
  getAssignment: (assignmentId) => apiClient(`/assignments/${enc(assignmentId)}`),
  submitAssignment: (assignmentId, submissionUrl) =>
    apiClient(`/assignments/${enc(assignmentId)}/submit`, { body: { submission_url: submissionUrl } }),
  /** Attach a file to an existing submission. */
  uploadSubmissionFile(submissionId, file) {
    const form = new FormData();
    form.append('purpose', 'assignment_file');
    form.append('target_id', submissionId);
    form.append('file', file);
    return apiClient('/uploads', { body: form });
  },

  // ----------------------------------------------------------- certificates
  getCertificates: () => apiClient('/certificates/my').then(listFrom),
  claimCertificate: (courseId) => apiClient(`/certificates/courses/${enc(courseId)}/claim`, { method: 'POST' }),
  downloadCertificatePdf: (certificateId) => apiBlob(`/certificates/${enc(certificateId)}/pdf`),
  verifyCertificate: (code) => apiClient(`/certificates/verify/${enc(code)}`),

  // --------------------------------------------------------------- wishlist
  async getWishlist() {
    const items = listFrom(await apiClient('/learning/wishlist'));
    return items.map((item) => ({
      ...normalizeCourse(item.course || { id: item.course_id }),
      wishlistId: item.id,
      savedAt: item.created_at,
    }));
  },
  addToWishlist: (courseId) => apiClient(`/learning/wishlist/${enc(courseId)}`, { method: 'POST' }),
  removeFromWishlist: (courseId) => apiClient(`/learning/wishlist/${enc(courseId)}`, { method: 'DELETE' }),

  // ----------------------------------------------------------- gamification
  getGamification: () => apiClient('/gamification/me'),
  getBadges: (earnedOnly = false) =>
    apiClient('/gamification/me/badges', { params: { earned_only: earnedOnly || undefined } }).then(listFrom),
  getActivity: (days = 30) => apiClient('/gamification/me/activity', { params: { days } }).then(listFrom),
  getLeaderboard: (period = 'all', limit = 20) => apiClient('/gamification/leaderboard', { params: { period, limit } }),

  // -------------------------------------------------------------------- Q&A
  getQuestions: (courseId, params = {}) =>
    apiClient(`/qa/courses/${enc(courseId)}/questions`, { params }).then(listFrom),
  getQuestion: (questionId) => apiClient(`/qa/questions/${enc(questionId)}`),
  askQuestion: (courseId, { title, body, lectureId }) =>
    apiClient(`/qa/courses/${enc(courseId)}/questions`, { body: { title, body, lecture_id: lectureId || null } }),
  answerQuestion: (questionId, body) => apiClient(`/qa/questions/${enc(questionId)}/answers`, { body: { body } }),
  upvoteAnswer: (answerId) => apiClient(`/qa/answers/${enc(answerId)}/upvote`, { method: 'POST' }),

  // ---------------------------------------------------------------- reviews
  getMyReviews: () => apiClient('/reviews/my').then(listFrom),
  createReview: (courseId, rating, text) =>
    apiClient('/reviews', { body: { course_id: courseId, rating, review_text: text || null } }),
  updateReview: (reviewId, rating, text) =>
    apiClient(`/reviews/${enc(reviewId)}`, { method: 'PUT', body: { rating, review_text: text || null } }),

  // ---------------------------------------------------------------- profile
  getProfile: () => apiClient('/users/me'),
  updateProfile: (data) => apiClient('/users/me', { method: 'PUT', body: data }),
  uploadAvatar(file) {
    const form = new FormData();
    form.append('purpose', 'avatar');
    form.append('file', file);
    return apiClient('/uploads', { body: form });
  },
};
