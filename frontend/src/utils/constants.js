// Values match the FastAPI backend exactly.
export const ROLES = {
  LEARNER: 'learner',
  INSTRUCTOR: 'instructor',
  SUPER_ADMIN: 'super_admin',
};

export const COURSE_STATUS = {
  DRAFT: 'draft',
  PENDING_REVIEW: 'pending_review',
  CHANGES_REQUESTED: 'changes_requested',
  PUBLISHED: 'published',
  REJECTED: 'rejected',
};

export const COURSE_STATUS_LABELS = {
  draft: 'Draft',
  pending_review: 'In review',
  changes_requested: 'Changes requested',
  published: 'Published',
  rejected: 'Rejected',
};

export const COURSE_STATUS_TONES = {
  draft: 'neutral',
  pending_review: 'info',
  changes_requested: 'warning',
  published: 'success',
  rejected: 'danger',
};

export const COURSE_LEVELS = [
  { value: 'beginner', label: 'Beginner' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'advanced', label: 'Advanced' },
  { value: 'all_levels', label: 'All levels' },
];

export function levelLabel(value) {
  if (!value) return '';
  const match = COURSE_LEVELS.find((l) => l.value === String(value).toLowerCase());
  return match ? match.label : String(value);
}
