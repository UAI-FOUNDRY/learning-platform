import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { courseService } from '../../services/courseService';
import { learnerService } from '../../services/learnerService';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { levelLabel } from '../../utils/constants';
import { useCatalogBase } from '../../hooks/useCatalogBase';

const UNPUBLISHED_PHRASES = {
  draft: 'is still a draft',
  pending_review: 'is waiting for review',
  changes_requested: 'needs changes before it can be approved',
  rejected: 'was rejected',
};
import { formatDate, formatDuration } from '../../utils/formatDate';

function Stars({ value, className = 'h-4 w-4' }) {
  return (
    <span className="inline-flex" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon
          key={n}
          name="star"
          className={`${className} ${value >= n - 0.25 ? 'fill-amber-400 text-amber-500' : 'text-cosmic'}`}
        />
      ))}
    </span>
  );
}

function EnrollPanel({ course, totalLectures, totalSeconds }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [enrolled, setEnrolled] = useState(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const isLearner = user?.role === 'learner';

  useEffect(() => {
    if (!isLearner) return;
    learnerService.isEnrolled(course.id).then(setEnrolled);
    learnerService
      .getWishlist()
      .then((items) => setSaved(items.some((c) => c.id === course.id)))
      .catch(() => {});
  }, [isLearner, course.id]);

  const enroll = async () => {
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }
    setBusy(true);
    setError('');
    try {
      await learnerService.enroll(course.id);
      navigate(`/learner/player/${course.id}`);
    } catch (err) {
      if (err.status === 409) navigate(`/learner/player/${course.id}`);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleSaved = async () => {
    setError('');
    try {
      if (saved) await learnerService.removeFromWishlist(course.id);
      else await learnerService.addToWishlist(course.id);
      setSaved(!saved);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-mocha-border bg-white shadow-warm-md">
      <div className="aspect-video bg-mocha">
        <CourseThumbnail course={course} />
      </div>
      <div className="space-y-3 p-5">
        {!user || isLearner ? (
          enrolled ? (
            <Button to={`/learner/player/${course.id}`} size="lg" className="w-full">
              Go to course
            </Button>
          ) : (
            <Button onClick={enroll} size="lg" className="w-full" loading={busy}>
              {user ? 'Enroll for free' : 'Sign in to enroll'}
            </Button>
          )
        ) : (
          <p className="rounded-lg bg-mocha-surface px-3 py-2 text-sm text-brown-muted">
            You're signed in as {user.role === 'instructor' ? 'an instructor' : 'an administrator'}. Use a learner
            account to enroll.
          </p>
        )}
        {isLearner && !enrolled && (
          <Button variant="secondary" className="w-full" onClick={toggleSaved}>
            <Icon name="heart" className={`h-4 w-4 ${saved ? 'fill-burgundy text-burgundy' : ''}`} />
            {saved ? 'Saved to wishlist' : 'Save for later'}
          </Button>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
        <ul className="space-y-2 border-t border-mocha-border pt-4 text-sm text-brown-soft">
          <li className="flex items-center gap-2">
            <Icon name="video" className="h-4 w-4 text-brown-muted" /> {totalLectures} lecture
            {totalLectures === 1 ? '' : 's'}
            {totalSeconds > 0 && ` · ${formatDuration(totalSeconds)}`}
          </li>
          {course.level && (
            <li className="flex items-center gap-2">
              <Icon name="chart" className="h-4 w-4 text-brown-muted" /> {levelLabel(course.level)}
            </li>
          )}
          {course.language && (
            <li className="flex items-center gap-2">
              <Icon name="book" className="h-4 w-4 text-brown-muted" /> Taught in {course.language}
            </li>
          )}
          <li className="flex items-center gap-2">
            <Icon name="award" className="h-4 w-4 text-brown-muted" /> Certificate on completion
          </li>
        </ul>
      </div>
    </div>
  );
}

export default function CourseDetails() {
  const { inShell, base } = useCatalogBase();
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [curriculum, setCurriculum] = useState([]);
  const [summary, setSummary] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [openSections, setOpenSections] = useState(() => new Set());
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setCourse(null);
    try {
      const [c, outline, ratings, list] = await Promise.all([
        courseService.getCourseById(id),
        courseService.getCurriculum(id).catch(() => []),
        courseService.getReviewSummary(id).catch(() => null),
        courseService.getReviews(id, { limit: 6 }).catch(() => []),
      ]);
      setCourse(c);
      setCurriculum(outline);
      setSummary(ratings);
      setReviews(list);
      setOpenSections(new Set(outline.slice(0, 1).map((s) => s.id)));
    } catch (err) {
      setError(err.status === 404 ? 'This course does not exist or is not published yet.' : err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <div className={`mx-auto max-w-xl space-y-4 ${inShell ? '' : 'px-4 py-16'}`}>
        <ErrorMessage message={error} />
        <Link to={base} className="text-sm font-medium text-burgundy hover:underline">
          ← Back to all courses
        </Link>
      </div>
    );
  }
  if (!course) return <Loader fullPage />;

  const lectures = curriculum.flatMap((s) => s.lectures);
  const totalSeconds = lectures.reduce((sum, l) => sum + (l.duration || 0), 0);
  const toggle = (sectionId) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });

  return (
    <div>
      {course.status !== 'published' && (
        <div
          className={`border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm text-amber-900 ${inShell ? 'mb-4 rounded-lg border' : 'border-b'}`}
        >
          Preview only: this course {UNPUBLISHED_PHRASES[course.status] || 'is not published'}. Learners can't see it
          until an administrator approves it.
        </div>
      )}
      <section
        className={
          inShell ? 'rounded-xl border border-mocha-border bg-mocha-card' : 'border-b border-mocha-border bg-mocha-card'
        }
      >
        <div className={inShell ? 'px-6 py-7' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8'}>
          <div className="max-w-3xl">
            <nav className="text-sm text-brown-muted" aria-label="Breadcrumb">
              <Link to={base} className="hover:text-burgundy">
                Courses
              </Link>
              {course.categoryName && (
                <>
                  {' / '}
                  <Link to={`${base}?category=${course.category_id}`} className="hover:text-burgundy">
                    {course.categoryName}
                  </Link>
                </>
              )}
            </nav>
            <h1 className="mt-3 font-serif text-3xl font-semibold leading-tight text-brown-soft sm:text-4xl">
              {course.title}
            </h1>
            {course.subtitle && <p className="mt-3 max-w-2xl text-lg text-brown-muted">{course.subtitle}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-brown-soft">
              {summary?.review_count > 0 && (
                <span className="flex items-center gap-1.5">
                  <span className="font-semibold">{summary.average_rating.toFixed(1)}</span>
                  <Stars value={summary.average_rating} />
                  <span className="text-brown-muted">
                    ({summary.review_count} review{summary.review_count === 1 ? '' : 's'})
                  </span>
                </span>
              )}
              {course.instructorName && (
                <span>
                  By <span className="font-medium">{course.instructorName}</span>
                </span>
              )}
              {course.published_at && (
                <span className="text-brown-muted">Published {formatDate(course.published_at)}</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <div
        className={`grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] ${inShell ? 'pt-8' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8'}`}
      >
        <aside className="lg:order-2">
          <div className="lg:sticky lg:top-20">
            <EnrollPanel course={course} totalLectures={lectures.length} totalSeconds={totalSeconds} />
          </div>
        </aside>
        <div className="max-w-3xl space-y-10 lg:order-1">
          {course.objectives.length > 0 && (
            <section className="rounded-xl border border-mocha-border bg-white p-6">
              <h2 className="text-lg font-semibold text-brown-soft">What you'll learn</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.objectives.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-brown-soft">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /> {item}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-semibold text-brown-soft">Course content</h2>
              <span className="text-sm text-brown-muted">
                {curriculum.length} section{curriculum.length === 1 ? '' : 's'} · {lectures.length} lecture
                {lectures.length === 1 ? '' : 's'}
                {totalSeconds > 0 && ` · ${formatDuration(totalSeconds)}`}
              </span>
            </div>
            {curriculum.length === 0 ? (
              <p className="mt-3 text-sm text-brown-muted">The outline for this course hasn't been published yet.</p>
            ) : (
              <div className="mt-4 divide-y divide-mocha-border overflow-hidden rounded-xl border border-mocha-border bg-white">
                {curriculum.map((section) => {
                  const open = openSections.has(section.id);
                  return (
                    <div key={section.id}>
                      <button
                        type="button"
                        onClick={() => toggle(section.id)}
                        aria-expanded={open}
                        className="flex w-full items-center justify-between gap-3 bg-mocha-surface/60 px-4 py-3 text-left hover:bg-mocha-surface"
                      >
                        <span className="flex items-center gap-2 font-medium text-brown-soft">
                          <Icon
                            name="chevronDown"
                            className={`h-4 w-4 transition-transform ${open ? '' : '-rotate-90'}`}
                          />
                          {section.title}
                        </span>
                        <span className="shrink-0 text-xs text-brown-muted">{section.lectures.length} lectures</span>
                      </button>
                      {open && (
                        <ul className="divide-y divide-mocha-border/60">
                          {section.lectures.length === 0 && (
                            <li className="px-4 py-3 text-sm text-brown-muted">No lectures yet.</li>
                          )}
                          {section.lectures.map((lecture) => (
                            <li
                              key={lecture.id}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 pl-10 text-sm"
                            >
                              <span className="flex items-center gap-2 text-brown-soft">
                                <Icon name="video" className="h-4 w-4 text-brown-muted" /> {lecture.title}
                              </span>
                              <span className="flex shrink-0 items-center gap-3 text-xs text-brown-muted">
                                {lecture.is_preview && <span className="font-medium text-burgundy">Free preview</span>}
                                {formatDuration(lecture.duration)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {course.prerequisites.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold text-brown-soft">Before you start</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-brown-soft">
                {course.prerequisites.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {course.description && (
            <section>
              <h2 className="text-lg font-semibold text-brown-soft">About this course</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-brown-soft">{course.description}</p>
            </section>
          )}

          <section>
            <h2 className="text-lg font-semibold text-brown-soft">Reviews</h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-brown-muted">No reviews yet.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((review) => (
                  <li key={review.id} className="rounded-xl border border-mocha-border bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-brown-soft">{review.reviewer_name || 'Learner'}</span>
                      <span className="text-xs text-brown-muted">{formatDate(review.created_at)}</span>
                    </div>
                    <Stars value={review.rating} className="mt-1 h-3.5 w-3.5" />
                    {review.review_text && <p className="mt-2 text-sm text-brown-soft">{review.review_text}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
