// Plain-English versions of the backend's audit action codes ("course.approved").
const PHRASES = {
  'course.approved': 'approved a course',
  'course.rejected': 'rejected a course',
  'course.changes_requested': 'requested changes on a course',
  'course.reopened': 'reopened a course for editing',
  'certificate.revoked': 'revoked a certificate',
  'content.auto_hidden': 'auto-hid reported content',
  'gamification.points_adjusted': 'adjusted a learner’s points',
  'qa_answer.moderated': 'moderated an answer',
  'qa_question.moderated': 'moderated a question',
  'report.updated': 'handled a content report',
  'review.moderated': 'moderated a review',
  'settings.updated': 'changed platform settings',
  'user.deleted': 'deleted a user',
  'user.updated': 'updated a user',
  'user.status_changed': 'changed a user’s status',
  'user.role_changed': 'changed a user’s role',
};

export function auditText(action = '') {
  if (PHRASES[action]) return PHRASES[action];
  const [entity, verb] = action.split('.');
  return verb ? `${verb.replace(/_/g, ' ')} (${entity.replace(/_/g, ' ')})` : action;
}
