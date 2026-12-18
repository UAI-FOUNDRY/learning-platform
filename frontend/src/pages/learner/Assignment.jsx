import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { learnerService } from '../../services/learnerService';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Input from '../../components/common/Input';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import { daysUntil, formatDateTime } from '../../utils/formatDate';

const STATUS = {
  submitted: { label: 'Submitted', tone: 'info' },
  resubmitted: { label: 'Resubmitted', tone: 'info' },
  graded: { label: 'Graded', tone: 'success' },
  late: { label: 'Late', tone: 'warning' },
};

function DeadlineNote({ deadline }) {
  if (!deadline) return <span>No deadline</span>;
  const days = daysUntil(deadline);
  if (days < 0) return <span className="text-red-700">Closed on {formatDateTime(deadline)}</span>;
  if (days === 0) return <span className="text-amber-700">Due today, {formatDateTime(deadline)}</span>;
  return (
    <span>
      Due {formatDateTime(deadline)} ({days} day{days === 1 ? '' : 's'} left)
    </span>
  );
}

export default function Assignment() {
  const { assignmentId } = useParams();
  const [searchParams] = useSearchParams();
  const courseId = searchParams.get('course');
  const backTo = courseId ? `/learner/player/${courseId}?assignment=${assignmentId}` : '/learner/my-learning';

  const [assignment, setAssignment] = useState(null);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editing, setEditing] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await learnerService.getAssignment(assignmentId);
      setAssignment(data);
      setLink(data.my_submission?.submission_url || '');
    } catch (err) {
      setError(err.message);
    }
  }, [assignmentId]);

  useEffect(() => {
    load();
  }, [load]);

  const submission = assignment?.my_submission;
  const closed = assignment?.deadline && daysUntil(assignment.deadline) < 0;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!/^https?:\/\/\S+\.\S+/.test(link.trim())) {
      setError('Enter a full link starting with http:// or https:// (for example a GitHub repo or shared drive file).');
      return;
    }
    setSubmitting(true);
    try {
      await learnerService.submitAssignment(assignmentId, link.trim());
      setNotice(submission ? 'Your work has been resubmitted.' : 'Your work has been submitted.');
      setEditing(false);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const attach = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !submission) return;
    setUploading(true);
    setError('');
    try {
      await learnerService.uploadSubmissionFile(submission.id, file);
      setNotice(`${file.name} attached.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  if (error && !assignment) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorMessage message={error} onRetry={load} />
        <Link to={backTo} className="text-sm font-medium text-burgundy hover:underline">
          ← Back to course
        </Link>
      </div>
    );
  }
  if (!assignment) return <Loader fullPage />;

  const status = submission ? STATUS[submission.status] || { label: submission.status, tone: 'neutral' } : null;
  const showForm = !submission || editing;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to={backTo} className="text-sm text-brown-muted hover:text-burgundy">
          ← Back to course
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-brown-soft">{assignment.title}</h1>
        <p className="mt-1 text-sm text-brown-muted">
          <DeadlineNote deadline={assignment.deadline} />
        </p>
      </div>

      <Card>
        <h2 className="text-sm font-semibold text-brown-soft">Instructions</h2>
        {assignment.instructions ? (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-brown-soft">{assignment.instructions}</p>
        ) : (
          <p className="mt-2 text-sm text-brown-muted">The instructor didn't add written instructions.</p>
        )}
      </Card>

      {submission && (
        <Card>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-brown-soft">Your submission</h2>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex flex-wrap gap-x-2">
              <dt className="text-brown-muted">Link:</dt>
              <dd>
                <a
                  href={submission.submission_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-burgundy hover:underline"
                >
                  {submission.submission_url}
                </a>
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-brown-muted">Submitted:</dt>
              <dd className="text-brown-soft">{formatDateTime(submission.submitted_at)}</dd>
            </div>
            {submission.resubmission_count > 0 && (
              <div className="flex gap-2">
                <dt className="text-brown-muted">Resubmissions:</dt>
                <dd className="text-brown-soft">{submission.resubmission_count}</dd>
              </div>
            )}
          </dl>

          {submission.grade && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-sm text-emerald-900">
                Grade: <span className="font-semibold">{submission.grade}</span>
              </p>
              {submission.feedback && (
                <p className="mt-2 whitespace-pre-line text-sm text-emerald-900">{submission.feedback}</p>
              )}
              {submission.graded_at && (
                <p className="mt-2 text-xs text-emerald-800">Graded {formatDateTime(submission.graded_at)}</p>
              )}
            </div>
          )}

          {!closed && !editing && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                Resubmit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
                Attach a file
              </Button>
              <input ref={fileRef} type="file" className="hidden" onChange={attach} />
            </div>
          )}
          {submission.grade && !closed && !editing && (
            <p className="mt-2 text-xs text-brown-muted">
              Resubmitting clears the current grade until it's marked again.
            </p>
          )}
        </Card>
      )}

      {notice && (
        <p role="status" className="text-sm text-emerald-700">
          {notice}
        </p>
      )}
      <ErrorMessage message={error} />

      {showForm &&
        (closed ? (
          <Card className="text-sm text-brown-muted">
            The deadline has passed, so this assignment no longer accepts submissions.
          </Card>
        ) : (
          <Card>
            <form onSubmit={submit} className="space-y-4">
              <h2 className="text-sm font-semibold text-brown-soft">
                {submission ? 'Resubmit your work' : 'Submit your work'}
              </h2>
              <Input
                label="Link to your work"
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://github.com/you/project"
                hint="Share a link the instructor can open, such as a repository or a shared document. You can attach files after submitting."
              />
              <div className="flex gap-2">
                <Button type="submit" loading={submitting}>
                  {submission ? 'Resubmit' : 'Submit'}
                </Button>
                {editing && (
                  <Button variant="ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          </Card>
        ))}
    </div>
  );
}
