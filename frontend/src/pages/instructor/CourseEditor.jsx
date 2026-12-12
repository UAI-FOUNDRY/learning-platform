import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { instructorService } from '../../services/instructorService';
import CourseWorkspaceHeader from '../../components/instructor/CourseWorkspaceHeader';
import CourseForm from '../../components/instructor/CourseForm';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { formatDateTime } from '../../utils/formatDate';

const ACTION_LABELS = {
  submitted: 'Submitted for review',
  approved: 'Approved and published',
  changes_requested: 'Changes requested',
  rejected: 'Rejected',
  unpublished: 'Reopened for editing',
};

/** Explains the current status and offers the one action that makes sense next. */
function StatusPanel({ course, lectureCount, onSubmit, onReopen, busy }) {
  const status = course.status;
  return (
    <Card>
      <h2 className="text-sm font-semibold text-brown-soft">Publishing</h2>
      {status === 'draft' && (
        <>
          <p className="mt-2 text-sm text-brown-muted">
            Not submitted yet. Learners can't see this course until you send it for review and an administrator approves
            it.
          </p>
          {lectureCount === 0 && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Add at least one section with a lecture first.{' '}
              <Link to={`/instructor/courses/${course.id}/curriculum`} className="font-medium underline">
                Open curriculum
              </Link>
            </p>
          )}
          <Button className="mt-4 w-full" onClick={onSubmit} loading={busy} disabled={lectureCount === 0}>
            Submit for review
          </Button>
        </>
      )}
      {status === 'changes_requested' && (
        <>
          <div className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">The reviewer asked for changes</p>
            {course.review_feedback && <p className="mt-1 whitespace-pre-line">{course.review_feedback}</p>}
          </div>
          <Button className="mt-4 w-full" onClick={onSubmit} loading={busy} disabled={lectureCount === 0}>
            Resubmit for review
          </Button>
        </>
      )}
      {status === 'pending_review' && (
        <p className="mt-2 text-sm text-brown-muted">
          Waiting for an administrator. Editing is locked until the review is done
          {course.submitted_at ? ` (submitted ${formatDateTime(course.submitted_at)})` : ''}.
        </p>
      )}
      {status === 'published' && (
        <>
          <p className="mt-2 text-sm text-brown-muted">
            Live in the catalog. To make changes, reopen it: it leaves the catalog while you edit, learners who already
            enrolled keep access, and it goes back for review when you resubmit.
          </p>
          <Button variant="secondary" className="mt-4 w-full" onClick={onReopen} loading={busy}>
            Reopen for editing
          </Button>
        </>
      )}
      {status === 'rejected' && (
        <div className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-900">
          <p className="font-medium">This course was rejected</p>
          {course.review_feedback && <p className="mt-1 whitespace-pre-line">{course.review_feedback}</p>}
          <p className="mt-2 text-red-800">
            Rejected courses can't be resubmitted. Create a new course if you'd like to try again.
          </p>
        </div>
      )}
    </Card>
  );
}

export default function CourseEditor() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [history, setHistory] = useState([]);
  const [lectureCount, setLectureCount] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [c, h, curriculum] = await Promise.all([
        instructorService.getCourse(id),
        instructorService.getApprovalHistory(id).catch(() => []),
        instructorService.getCurriculum(id).catch(() => null),
      ]);
      setCourse(c);
      setHistory(h);
      // null = unknown; let the backend decide in that case.
      setLectureCount(curriculum ? curriculum.reduce((n, s) => n + s.lectures.length, 0) : null);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (fn, successText) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      await load();
      if (successText) setNotice(successText);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async (data) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      setCourse(await instructorService.updateCourse(id, data));
      setNotice('Changes saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const uploadThumbnail = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      await instructorService.uploadThumbnail(id, file);
      await load();
      setNotice('Cover image updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  if (!course && error) return <ErrorMessage message={error} onRetry={load} />;
  if (!course) return <Loader fullPage />;

  const editable = course.status === 'draft' || course.status === 'changes_requested';

  return (
    <div>
      <CourseWorkspaceHeader course={course} />

      <div className="mb-4 space-y-2">
        <ErrorMessage message={error} />
        {notice && (
          <p role="status" className="text-sm text-emerald-700">
            {notice}
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          {!editable && (
            <p className="mb-5 rounded-lg bg-mocha-surface px-3 py-2 text-sm text-brown-muted">
              {course.status === 'published'
                ? 'This course is live. Reopen it to edit the details.'
                : course.status === 'pending_review'
                  ? 'Editing is locked while the course is being reviewed.'
                  : 'This course can no longer be edited.'}
            </p>
          )}
          <CourseForm
            initial={course}
            onSubmit={save}
            submitLabel="Save changes"
            saving={saving}
            disabled={!editable}
          />
        </Card>

        <div className="space-y-6">
          <StatusPanel
            course={course}
            lectureCount={lectureCount}
            busy={busy}
            onSubmit={() =>
              run(
                () => instructorService.submitForReview(id),
                'Sent for review. You will be notified when it has been checked.'
              )
            }
            onReopen={() => setConfirmReopen(true)}
          />

          <Card>
            <h2 className="text-sm font-semibold text-brown-soft">Cover image</h2>
            <div className="mt-3 aspect-video overflow-hidden rounded-lg bg-mocha">
              <CourseThumbnail course={course} />
            </div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              onClick={() => fileRef.current?.click()}
              loading={uploading}
              disabled={!editable}
            >
              {course.thumbnail ? 'Replace image' : 'Upload image'}
            </Button>
            <p className="mt-1.5 text-xs text-brown-muted">16:9 works best. JPG, PNG or WebP.</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={uploadThumbnail}
            />
          </Card>

          {history.length > 0 && (
            <Card>
              <h2 className="text-sm font-semibold text-brown-soft">History</h2>
              <ol className="mt-3 space-y-3">
                {history.map((entry) => (
                  <li key={entry.id} className="border-l-2 border-mocha-border pl-3 text-sm">
                    <p className="font-medium text-brown-soft">{ACTION_LABELS[entry.action] || entry.action}</p>
                    <p className="text-xs text-brown-muted">
                      {entry.actor_name ? `${entry.actor_name} · ` : ''}
                      {formatDateTime(entry.created_at)}
                    </p>
                    {entry.comment && <p className="mt-1 text-xs text-brown-soft">{entry.comment}</p>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmReopen}
        onCancel={() => setConfirmReopen(false)}
        onConfirm={() => {
          setConfirmReopen(false);
          run(
            () => instructorService.reopenCourse(id),
            'Course reopened. It is hidden from the catalog until it is approved again.'
          );
        }}
        title="Reopen this course?"
        message="It will leave the public catalog while you edit. Enrolled learners keep access. You'll need to submit it for review again."
        confirmLabel="Reopen"
        variant="primary"
      />
    </div>
  );
}
