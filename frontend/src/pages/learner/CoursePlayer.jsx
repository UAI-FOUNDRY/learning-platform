import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { learnerService } from '../../services/learnerService';
import CurriculumSidebar from '../../components/player/CurriculumSidebar';
import LectureViewer from '../../components/player/LectureViewer';
import NotesPanel from '../../components/player/NotesPanel';
import QAPanel from '../../components/player/QAPanel';
import ReviewDialog from '../../components/player/ReviewDialog';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import ProgressBar from '../../components/common/ProgressBar';
import Icon from '../../components/common/Icon';
import { formatDate } from '../../utils/formatDate';

const TABS = [
  ['overview', 'Overview'],
  ['notes', 'Notes'],
  ['qa', 'Q&A'],
];

export default function CoursePlayer() {
  const { courseId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [completedIds, setCompletedIds] = useState(new Set());
  const [percent, setPercent] = useState(0);
  const [tab, setTab] = useState('overview');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const [showContents, setShowContents] = useState(false);
  const [certificateState, setCertificateState] = useState('idle'); // idle | claiming | claimed
  const videoRef = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const result = await learnerService.getCoursePlayerData(courseId);
      setData(result);
      setCompletedIds(new Set(result.progress?.completed_lecture_ids || []));
      setPercent(Math.round(result.progress?.completion_percentage || 0));
    } catch (err) {
      setError(err.status === 404 ? 'This course could not be found.' : err.message);
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  const lectures = useMemo(() => (data?.curriculum || []).flatMap((s) => s.lectures), [data]);
  const enrolled = Boolean(data?.progress);

  // Current item comes from the URL (?lecture=, ?quiz=, ?assignment=) so it survives refresh.
  const current = useMemo(() => {
    for (const type of ['lecture', 'quiz', 'assignment']) {
      const id = searchParams.get(type);
      if (id) return { type, id };
    }
    const fallback = data?.progress?.next_lecture_id || lectures[0]?.id;
    return fallback ? { type: 'lecture', id: fallback } : null;
  }, [searchParams, data, lectures]);

  const select = (item) => {
    setSearchParams({ [item.type]: item.id }, { replace: false });
    setActionError('');
    setShowContents(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const lecture = current?.type === 'lecture' ? lectures.find((l) => l.id === current.id) : null;
  const lectureIndex = lecture ? lectures.indexOf(lecture) : -1;
  const nextLecture = lectureIndex >= 0 ? lectures[lectureIndex + 1] : null;
  const prevLecture = lectureIndex > 0 ? lectures[lectureIndex - 1] : null;

  const assessment = useMemo(() => {
    if (!current || current.type === 'lecture') return null;
    for (const section of data?.curriculum || []) {
      const list = current.type === 'quiz' ? section.quizzes : section.assignments;
      const found = list.find((x) => x.id === current.id);
      if (found) return { ...found, sectionTitle: section.title };
    }
    return null;
  }, [current, data]);

  const setCompleted = async (lectureId, value) => {
    setSaving(true);
    setActionError('');
    try {
      await learnerService.setLectureCompleted(lectureId, value);
      setCompletedIds((prev) => {
        const next = new Set(prev);
        if (value) next.add(lectureId);
        else next.delete(lectureId);
        return next;
      });
      const progress = await learnerService.getCourseProgress(courseId);
      setPercent(Math.round(progress?.completion_percentage || 0));
      setData((d) => ({ ...d, progress }));
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const savePosition = useCallback(
    (seconds) => {
      if (lecture && enrolled) learnerService.saveLecturePosition(lecture.id, seconds).catch(() => {});
    },
    [lecture, enrolled]
  );

  const claimCertificate = async () => {
    setCertificateState('claiming');
    setActionError('');
    try {
      await learnerService.claimCertificate(courseId);
      setCertificateState('claimed');
    } catch (err) {
      // Already issued counts as success.
      if (err.status === 409) setCertificateState('claimed');
      else {
        setCertificateState('idle');
        setActionError(err.message);
      }
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <ErrorMessage message={error} onRetry={load} />
        <Link to="/learner/my-learning" className="text-sm font-medium text-burgundy hover:underline">
          ← Back to my learning
        </Link>
      </div>
    );
  }

  if (!data) return <Loader fullPage />;

  const { course, curriculum } = data;
  const isComplete = percent >= 100;

  const contents = (
    <CurriculumSidebar curriculum={curriculum} current={current} completedIds={completedIds} onSelect={select} />
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <Link to="/learner/my-learning" className="text-sm text-brown-muted hover:text-burgundy">
            ← My learning
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-brown-soft sm:text-2xl">{course?.title}</h1>
          {course?.instructorName && <p className="mt-0.5 text-sm text-brown-muted">{course.instructorName}</p>}
        </div>
        {enrolled && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-44">
              <div className="mb-1 flex justify-between text-xs text-brown-muted">
                <span>Progress</span>
                <span className="font-medium text-brown-soft">{percent}%</span>
              </div>
              <ProgressBar value={percent} label="Course progress" />
            </div>
            <Button variant="secondary" size="sm" onClick={() => setReviewOpen(true)}>
              Rate course
            </Button>
          </div>
        )}
      </div>

      {!enrolled && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          You're previewing this course.{' '}
          <Link to={`/learner/courses/${courseId}`} className="font-medium underline">
            Enroll
          </Link>{' '}
          to watch every lecture and track your progress.
        </div>
      )}

      {isComplete && enrolled && (
        <div className="flex flex-col gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 sm:flex-row sm:items-center sm:justify-between">
          <span>You've finished every lecture in this course. Nicely done.</span>
          {certificateState === 'claimed' ? (
            <Link to="/learner/certificates" className="font-medium underline">
              View your certificate
            </Link>
          ) : (
            <Button size="sm" onClick={claimCertificate} loading={certificateState === 'claiming'}>
              Get certificate
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5">
          {lecture && (
            <>
              <LectureViewer
                ref={videoRef}
                lecture={lecture}
                locked={!enrolled && !lecture.content_url}
                onEnded={() => enrolled && !completedIds.has(lecture.id) && setCompleted(lecture.id, true)}
                onPosition={savePosition}
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-semibold text-brown-soft">{lecture.title}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {prevLecture && (
                    <Button variant="ghost" size="sm" onClick={() => select({ type: 'lecture', id: prevLecture.id })}>
                      Previous
                    </Button>
                  )}
                  {enrolled && (
                    <Button
                      variant={completedIds.has(lecture.id) ? 'secondary' : 'primary'}
                      size="sm"
                      loading={saving}
                      onClick={() => setCompleted(lecture.id, !completedIds.has(lecture.id))}
                    >
                      {completedIds.has(lecture.id) ? (
                        <>
                          <Icon name="check" className="h-4 w-4" /> Completed
                        </>
                      ) : (
                        'Mark complete'
                      )}
                    </Button>
                  )}
                  {nextLecture && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => select({ type: 'lecture', id: nextLecture.id })}
                    >
                      Next lecture
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}

          {assessment && (
            <Card className="py-8 text-center">
              <p className="text-xs uppercase tracking-wide text-brown-muted">{assessment.sectionTitle}</p>
              <h2 className="mt-1 text-xl font-semibold text-brown-soft">{assessment.title}</h2>
              {current.type === 'quiz' ? (
                <>
                  <p className="mt-2 text-sm text-brown-muted">
                    {assessment.question_count ? `${assessment.question_count} questions · ` : ''}Pass mark{' '}
                    {assessment.passing_score}%
                  </p>
                  <Button
                    to={`/learner/quiz/${assessment.id}?course=${courseId}`}
                    className="mt-5"
                    disabled={!enrolled}
                  >
                    Start quiz
                  </Button>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm text-brown-muted">
                    {assessment.deadline ? `Due ${formatDate(assessment.deadline)}` : 'No deadline'}
                  </p>
                  <Button to={`/learner/assignment/${assessment.id}?course=${courseId}`} className="mt-5">
                    Open assignment
                  </Button>
                </>
              )}
            </Card>
          )}

          {!lecture && !assessment && (
            <Card className="py-10 text-center text-sm text-brown-muted">
              This course doesn't have any lectures yet. Check back soon.
            </Card>
          )}

          <ErrorMessage message={actionError} />

          {/* Mobile: course contents toggle */}
          <div className="lg:hidden">
            <Button variant="secondary" className="w-full" onClick={() => setShowContents((v) => !v)}>
              {showContents ? 'Hide course contents' : 'Show course contents'}
            </Button>
            {showContents && (
              <Card padded={false} className="mt-3">
                {contents}
              </Card>
            )}
          </div>

          {/* Tabs */}
          <div>
            <div className="flex gap-1 border-b border-mocha-border" role="tablist">
              {TABS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={`-mb-px border-b-2 px-4 pb-2.5 text-sm ${
                    tab === value
                      ? 'border-burgundy font-medium text-burgundy'
                      : 'border-transparent text-brown-muted hover:text-brown-soft'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="pt-5">
              {tab === 'overview' && (
                <div className="space-y-5 text-sm text-brown-soft">
                  {course?.description ? (
                    <p className="whitespace-pre-line leading-relaxed">{course.description}</p>
                  ) : (
                    <p className="text-brown-muted">No description provided.</p>
                  )}
                  {course?.objectives?.length > 0 && (
                    <div>
                      <h3 className="mb-2 font-semibold">What you'll learn</h3>
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {course.objectives.map((item) => (
                          <li key={item} className="flex gap-2">
                            <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              {tab === 'notes' &&
                (enrolled && lecture ? (
                  <NotesPanel
                    lectureId={lecture.id}
                    getCurrentTime={() => videoRef.current?.currentTime}
                    onSeek={(s) => {
                      if (videoRef.current) {
                        videoRef.current.currentTime = s;
                        videoRef.current.play().catch(() => {});
                      }
                    }}
                  />
                ) : (
                  <p className="text-sm text-brown-muted">
                    Open a lecture to take notes{enrolled ? '' : ' (enrolled learners only)'}.
                  </p>
                ))}
              {tab === 'qa' &&
                (enrolled ? (
                  <QAPanel courseId={courseId} lectureId={lecture?.id} />
                ) : (
                  <p className="text-sm text-brown-muted">Enroll to ask and answer questions.</p>
                ))}
            </div>
          </div>
        </div>

        {/* Desktop course contents */}
        <aside className="hidden lg:block">
          <Card padded={false} className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
            <div className="border-b border-mocha-border px-4 py-3">
              <h2 className="text-sm font-semibold text-brown-soft">Course contents</h2>
              <p className="text-xs text-brown-muted">
                {completedIds.size} of {lectures.length} lectures done
              </p>
            </div>
            {contents}
          </Card>
        </aside>
      </div>

      <ReviewDialog
        isOpen={reviewOpen}
        onClose={() => setReviewOpen(false)}
        courseId={courseId}
        courseTitle={course?.title}
      />
    </div>
  );
}
