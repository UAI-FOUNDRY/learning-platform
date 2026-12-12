import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { courseService } from '../../services/courseService';
import StatusBadge from '../../components/instructor/StatusBadge';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { levelLabel } from '../../utils/constants';
import { formatDateTime, formatDuration } from '../../utils/formatDate';
import { mediaKind } from '../../components/player/media';

const DECISIONS = {
  changes: {
    title: 'Request changes',
    label: 'Send to instructor',
    placeholder: 'What should the instructor fix before this can be published?',
  },
  reject: {
    title: 'Reject course',
    label: 'Reject course',
    placeholder: 'Why is this course being rejected? The instructor will see this.',
  },
};

export default function CourseReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [curriculum, setCurriculum] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [openLecture, setOpenLecture] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [c, cur, h] = await Promise.all([
        courseService.getCourseById(id),
        courseService.getCurriculum(id, { withAssessments: true }),
        courseService.getApprovalHistory(id).catch(() => []),
      ]);
      setCourse(c);
      setCurriculum(cur);
      setHistory(h);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      navigate('/admin/approvals');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const submitDecision = () => {
    if (!note.trim()) return;
    act(() =>
      decision === 'reject'
        ? courseService.rejectCourse(id, note.trim())
        : courseService.requestChanges(id, note.trim())
    );
  };

  if (!course && error) return <ErrorMessage message={error} onRetry={load} />;
  if (!course) return <Loader fullPage />;

  const lectures = curriculum.flatMap((s) => s.lectures);
  const pending = course.status === 'pending_review';
  const media = openLecture ? mediaKind(openLecture.content_url) : null;

  return (
    <div className="space-y-6">
      <div>
        <Link to="/admin/approvals" className="text-sm text-brown-muted hover:text-burgundy">
          ← Approvals
        </Link>
        <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-brown-soft">{course.title}</h1>
            <StatusBadge status={course.status} />
          </div>
          {pending && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setNote('');
                  setDecision('changes');
                }}
                disabled={busy}
              >
                Request changes
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  setNote('');
                  setDecision('reject');
                }}
                disabled={busy}
              >
                Reject
              </Button>
              <Button onClick={() => act(() => courseService.approveCourse(id))} loading={busy}>
                Approve and publish
              </Button>
            </div>
          )}
        </div>
      </div>

      <ErrorMessage message={error} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card>
            {course.subtitle && <p className="text-brown-soft">{course.subtitle}</p>}
            {course.description ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-brown-soft">{course.description}</p>
            ) : (
              <p className="text-sm text-amber-800">No description provided.</p>
            )}
            {course.objectives.length > 0 && (
              <>
                <h3 className="mt-5 text-sm font-semibold text-brown-soft">Learning objectives</h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-brown-soft">
                  {course.objectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Card padded={false}>
            <div className="border-b border-mocha-border px-5 py-3">
              <h2 className="text-sm font-semibold text-brown-soft">Curriculum</h2>
              <p className="text-xs text-brown-muted">
                {curriculum.length} sections · {lectures.length} lectures · click a lecture to check its content
              </p>
            </div>
            {curriculum.map((section, i) => (
              <div key={section.id} className="border-b border-mocha-border/70 last:border-0">
                <p className="bg-mocha-surface/60 px-5 py-2 text-sm font-medium text-brown-soft">
                  {i + 1}. {section.title}
                </p>
                <ul>
                  {section.lectures.map((l) => (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => setOpenLecture(l)}
                        className="flex w-full items-center justify-between gap-3 px-5 py-2 text-left text-sm hover:bg-mocha-surface"
                      >
                        <span className="flex items-center gap-2 text-brown-soft">
                          <Icon name="video" className="h-4 w-4 text-brown-muted" /> {l.title}
                        </span>
                        <span className={`text-xs ${l.content_url ? 'text-brown-muted' : 'text-amber-700'}`}>
                          {l.content_url ? formatDuration(l.duration) || 'Has content' : 'No content'}
                        </span>
                      </button>
                    </li>
                  ))}
                  {section.quizzes.map((q) => (
                    <li key={q.id} className="flex items-center justify-between px-5 py-2 text-sm">
                      <span className="flex items-center gap-2 text-brown-soft">
                        <Icon name="checkCircle" className="h-4 w-4 text-brown-muted" /> Quiz: {q.title}
                      </span>
                      <span className="text-xs text-brown-muted">{q.question_count ?? 0} questions</span>
                    </li>
                  ))}
                  {section.assignments.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 px-5 py-2 text-sm text-brown-soft">
                      <Icon name="file" className="h-4 w-4 text-brown-muted" /> Assignment: {a.title}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Card>
        </div>

        <div className="space-y-6">
          <Card padded={false} className="overflow-hidden">
            <div className="aspect-video bg-mocha">
              <CourseThumbnail course={course} />
            </div>
            <dl className="space-y-2 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-brown-muted">Instructor</dt>
                <dd className="text-right text-brown-soft">{course.instructorName || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-brown-muted">Category</dt>
                <dd className="text-right text-brown-soft">{course.categoryName || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-brown-muted">Level</dt>
                <dd className="text-brown-soft">{levelLabel(course.level) || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-brown-muted">Language</dt>
                <dd className="text-brown-soft">{course.language || '—'}</dd>
              </div>
              {course.submitted_at && (
                <div className="flex justify-between gap-3">
                  <dt className="text-brown-muted">Submitted</dt>
                  <dd className="text-right text-brown-soft">{formatDateTime(course.submitted_at)}</dd>
                </div>
              )}
            </dl>
          </Card>

          {history.length > 0 && (
            <Card>
              <h2 className="text-sm font-semibold text-brown-soft">History</h2>
              <ol className="mt-3 space-y-3">
                {history.map((h) => (
                  <li key={h.id} className="border-l-2 border-mocha-border pl-3 text-sm">
                    <p className="font-medium capitalize text-brown-soft">{h.action.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-brown-muted">
                      {h.actor_name ? `${h.actor_name} · ` : ''}
                      {formatDateTime(h.created_at)}
                    </p>
                    {h.comment && <p className="mt-1 text-xs text-brown-soft">{h.comment}</p>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(decision)}
        onClose={() => setDecision(null)}
        title={decision ? DECISIONS[decision].title : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <Button
              variant={decision === 'reject' ? 'danger' : 'primary'}
              onClick={submitDecision}
              loading={busy}
              disabled={!note.trim()}
            >
              {decision ? DECISIONS[decision].label : ''}
            </Button>
          </>
        }
      >
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={6}
          autoFocus
          aria-label="Message to the instructor"
          placeholder={decision ? DECISIONS[decision].placeholder : ''}
          className="w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
        />
      </Modal>

      <Modal isOpen={Boolean(openLecture)} onClose={() => setOpenLecture(null)} title={openLecture?.title} size="xl">
        {openLecture &&
          (!openLecture.content_url ? (
            <p className="text-sm text-amber-800">This lecture has no content.</p>
          ) : media.kind === 'video' ? (
            <video src={media.src} controls className="aspect-video w-full rounded-lg bg-black" />
          ) : media.kind === 'embed' ? (
            <iframe
              src={media.src}
              title={openLecture.title}
              className="aspect-video w-full rounded-lg"
              allowFullScreen
            />
          ) : (
            <a
              href={media.src}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-burgundy hover:underline"
            >
              Open content in a new tab
            </a>
          ))}
      </Modal>
    </div>
  );
}
