/**
 * Admin-Approved Instructor Access (backend: app/api/instructor_requests.py).
 *
 * Until request storage is connected on the server (Stage 2), every call except the email
 * previews answers 503 with code `instructor_requests_unavailable`; use
 * `isRequestsUnavailable(err)` to show an honest "not available yet" state.
 */
import { apiClient } from './api';

const enc = encodeURIComponent;

export const INSTRUCTOR_REQUESTS_CHANGED_EVENT = 'learnspace:instructor-requests-changed';

export function isRequestsUnavailable(err) {
  return err?.status === 503 && err?.data?.detail?.code === 'instructor_requests_unavailable';
}

/** The structured reason /auth/login gives for a pending or rejected applicant, or null. */
export function instructorLoginBlock(err) {
  const detail = err?.data?.detail;
  if (err?.status !== 403 || !detail || typeof detail !== 'object') return null;
  return ['instructor_request_pending', 'instructor_request_rejected'].includes(detail.code) ? detail : null;
}

export const instructorRequestService = {
  // ---------------------------------------------------------------- public
  /** POST /instructor-requests -> { request_id, status, message }. Creates no account, no token. */
  submit: (data) => apiClient('/instructor-requests', { body: data }),

  /** POST /instructor-requests/status -> { status, submitted_at, rejection_reason, can_reapply } */
  checkStatus: (email, password) => apiClient('/instructor-requests/status', { body: { email, password } }),

  // ----------------------------------------------------------- super admin
  /** GET /admin/instructor-requests -> { items, total, page, limit, total_pages } */
  list: ({ status, q, page = 1, limit = 20 } = {}) =>
    apiClient('/admin/instructor-requests', { params: { status, q, page, limit } }),

  /** GET /admin/instructor-requests/counts -> { pending, approved, rejected } */
  counts: () => apiClient('/admin/instructor-requests/counts'),

  get: (id) => apiClient(`/admin/instructor-requests/${enc(id)}`),

  /** -> { request, email_sent, message } */
  approve: (id) => apiClient(`/admin/instructor-requests/${enc(id)}/approve`, { method: 'POST' }),

  /** reason is mandatory (min. 10 characters). -> { request, email_sent, message } */
  reject: (id, reason, canReapply = true) =>
    apiClient(`/admin/instructor-requests/${enc(id)}/reject`, { body: { reason, can_reapply: canReapply } }),

  /** Tell the sidebar badge (and anything else listening) to refresh its counts. */
  announceChange: () => window.dispatchEvent(new CustomEvent(INSTRUCTOR_REQUESTS_CHANGED_EVENT)),
};
