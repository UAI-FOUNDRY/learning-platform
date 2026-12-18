import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { instructorService } from '../../services/instructorService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { formatDateTime, formatRelativeTime } from '../../utils/formatDate';

function GradeDialog({ submission, onClose, onGraded }) {
  const [grade, setGrade] = useState('');
  const [feedback, setFeedback] = useState('');
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!submission) return;
    setGrade(submission.grade || '');
    setFeedback(submission.feedback || '');
    setError('');
    setFiles([]);
    instructorService
      .getSubmissionFiles(submission.id)
      .then(setFiles)
      .catch(() => {});
  }, [submission]);

  const save = async () => {
    if (!grade.trim()) {
      setError('Enter a grade, for example 85/100 or A.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await instructorService.gradeSubmission(submission.id, grade.trim(), feedback.trim());
      onGraded();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(submission)}
      onClose={onClose}
      title={`Grade ${submission?.user_name || 'submission'}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save grade
          </Button>
        </>
      }
    >
      {submission && (
        <div className="space-y-4">
          <div className="rounded-lg bg-mocha-surface p-3 text-sm">
            <p className="text-brown-muted">Submitted {formatDateTime(submission.submitted_at)}</p>
            <a
              href={submission.submission_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 break-all font-medium text-burgundy hover:underline"
            >
              Open submitted work <Icon name="external" className="h-3.5 w-3.5" />
            </a>
            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f) => (
                  <li key={f.id}>
                    <a
                      href={f.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-burgundy hover:underline"
                    >
                      <Icon name="file" className="h-3.5 w-3.5" /> {f.file_name}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Input
            label="Grade"
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            placeholder="e.g. 85/100"
            autoFocus
          />
          <div>
            <label htmlFor="grade-feedback" className="text-sm font-medium text-brown-soft">
              Feedback for the learner
            </label>
            <textarea
              id="grade-feedback"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows={5}
              className="mt-1.5 w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
            />
          </div>
          <ErrorMessage message={error} />
        </div>
      )}
    </Modal>
  );
}

export default function Submissions() {
  const { user } = useAuth();
  const [assignments, setAssignments] = useState(null);
  const [selected, setSelected] = useState(null);
  const [submissions, setSubmissions] = useState(null);
  const [grading, setGrading] = useState(null);
  const [showGraded, setShowGraded] = useState(false);
  const [error, setError] = useState('');

  const loadAssignments = useCallback(async () => {
    setError('');
    try {
      const courses = await instructorService.getMyCourses(user.id);
      const perCourse = await Promise.all(
        courses.map((course) =>
          instructorService
            .getCourseAnalytics(course.id)
            .then((a) => (a.assignments || []).map((asg) => ({ ...asg, courseTitle: course.title })))
            .catch(() => [])
        )
      );
      const all = perCourse
        .flat()
        .sort((a, b) => b.pending_grading - a.pending_grading || a.title.localeCompare(b.title));
      setAssignments(all);
      setSelected((current) => current && all.find((a) => a.assignment_id === current.assignment_id));
    } catch (err) {
      setError(err.message);
      setAssignments([]);
    }
  }, [user.id]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const loadSubmissions = useCallback(async (assignment) => {
    setSubmissions(null);
    try {
      setSubmissions(await instructorService.getSubmissions(assignment.assignment_id));
    } catch (err) {
      setError(err.message);
      setSubmissions([]);
    }
  }, []);

  useEffect(() => {
    if (selected) loadSubmissions(selected);
  }, [selected, loadSubmissions]);

  if (assignments === null) return <Loader fullPage />;

  const pendingTotal = assignments.reduce((n, a) => n + a.pending_grading, 0);
  const visibleSubs = (submissions || []).filter((s) => showGraded || s.status !== 'graded');

  return (
    <PageContainer
      title="Submissions"
      subtitle={pendingTotal ? `${pendingTotal} waiting to be graded.` : 'Nothing waiting to be graded.'}
    >
      <ErrorMessage message={error} onRetry={loadAssignments} />

      {assignments.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="inbox" />}
            title="No assignments yet"
            description="Add an assignment to a course from its curriculum page. Submissions show up here."
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <Card padded={false} className="h-fit">
            <ul className="divide-y divide-mocha-border">
              {assignments.map((a) => (
                <li key={a.assignment_id}>
                  <button
                    type="button"
                    onClick={() => setSelected(a)}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left ${
                      selected?.assignment_id === a.assignment_id ? 'bg-burgundy/10' : 'hover:bg-mocha-surface'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-brown-soft">{a.title}</span>
                      <span className="block truncate text-xs text-brown-muted">{a.courseTitle}</span>
                    </span>
                    {a.pending_grading > 0 ? (
                      <Badge tone="warning">{a.pending_grading}</Badge>
                    ) : (
                      <span className="text-xs text-brown-muted">{a.submissions}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card padded={false}>
            {!selected ? (
              <EmptyState title="Choose an assignment" description="Pick one on the left to see its submissions." />
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mocha-border px-4 py-3">
                  <div>
                    <h2 className="font-medium text-brown-soft">{selected.title}</h2>
                    <p className="text-xs text-brown-muted">
                      {selected.submissions} submitted · {selected.graded} graded
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-brown-muted">
                    <input
                      type="checkbox"
                      checked={showGraded}
                      onChange={(e) => setShowGraded(e.target.checked)}
                      className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
                    />
                    Show graded
                  </label>
                </div>
                {submissions === null ? (
                  <Loader />
                ) : visibleSubs.length === 0 ? (
                  <EmptyState
                    title={submissions.length ? 'All caught up' : 'No submissions yet'}
                    description={submissions.length ? 'Every submission has been graded.' : undefined}
                  />
                ) : (
                  <ul className="divide-y divide-mocha-border">
                    {visibleSubs.map((s) => (
                      <li key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-brown-soft">{s.user_name || 'Learner'}</p>
                          <p className="text-xs text-brown-muted">
                            {s.user_email && `${s.user_email} · `}submitted {formatRelativeTime(s.submitted_at)}
                            {s.resubmission_count > 0 && ` · resubmitted ${s.resubmission_count}×`}
                          </p>
                        </div>
                        {s.status === 'graded' ? (
                          <Badge tone="success">{s.grade}</Badge>
                        ) : (
                          <Badge tone="warning">Needs grading</Badge>
                        )}
                        <Button
                          size="sm"
                          variant={s.status === 'graded' ? 'secondary' : 'primary'}
                          onClick={() => setGrading(s)}
                        >
                          {s.status === 'graded' ? 'Edit grade' : 'Grade'}
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      <GradeDialog
        submission={grading}
        onClose={() => setGrading(null)}
        onGraded={() => {
          setGrading(null);
          if (selected) loadSubmissions(selected);
          loadAssignments();
        }}
      />
    </PageContainer>
  );
}
