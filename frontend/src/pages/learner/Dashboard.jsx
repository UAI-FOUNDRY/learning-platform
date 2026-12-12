import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { learnerService } from '../../services/learnerService';
import LearnerCourseCard from '../../components/learner/LearnerCourseCard';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import Skeleton from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ProgressBar from '../../components/common/ProgressBar';
import Icon from '../../components/common/Icon';
import { parseDate } from '../../utils/formatDate';

const FOCUS_RING =
  'rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 focus-visible:ring-offset-2 focus-visible:ring-offset-mocha-surface';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** Small inline message for a side panel whose own request failed. */
function PanelError({ what, onRetry }) {
  return (
    <p className="mt-3 text-sm text-brown-muted">
      Couldn&apos;t load {what}.{' '}
      <button
        type="button"
        onClick={onRetry}
        className={`font-medium text-burgundy underline underline-offset-2 ${FOCUS_RING}`}
      >
        Try again
      </button>
    </p>
  );
}

/** Minutes learned per day for the last two weeks. `days` is null when the request failed. */
function ActivityChart({ days, onRetry }) {
  const list = days || [];
  const max = Math.max(1, ...list.map((d) => d.minutes_learned || 0));
  const total = list.reduce((sum, d) => sum + (d.minutes_learned || 0), 0);
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-brown-soft">Last 14 days</h2>
        {list.length > 0 && <span className="text-xs tabular-nums text-brown-muted">{total} min learned</span>}
      </div>
      {days === null ? (
        <PanelError what="your activity" onRetry={onRetry} />
      ) : list.length === 0 ? (
        <p className="mt-3 text-sm text-brown-muted">
          Your daily learning time will show up here once you start a lecture.
        </p>
      ) : (
        <>
          <div
            className="mt-4 flex h-24 items-end gap-1"
            role="img"
            aria-label={`${total} minutes learned in the last 14 days`}
          >
            {list.map((d) => {
              const minutes = d.minutes_learned || 0;
              return (
                <div
                  key={d.date}
                  className="flex h-full flex-1 flex-col items-center justify-end"
                  title={`${d.date}: ${minutes} min`}
                >
                  <div
                    className={`w-full rounded-sm ${minutes ? 'bg-burgundy/70' : 'bg-mocha'}`}
                    style={{ height: `${Math.max(4, (minutes / max) * 100)}%` }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-brown-muted" aria-hidden="true">
            <span>{parseDate(list[0].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            <span>Today</span>
          </div>
        </>
      )}
    </Card>
  );
}

/** `badges` is null when the request failed. */
function BadgesPanel({ badges, earnedCount, onRetry }) {
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-brown-soft">Badges</h2>
        {earnedCount != null && <span className="text-xs tabular-nums text-brown-muted">{earnedCount} earned</span>}
      </div>
      {badges === null ? (
        <PanelError what="your badges" onRetry={onRetry} />
      ) : badges.length === 0 ? (
        <p className="mt-3 text-sm text-brown-muted">Complete lectures and quizzes to earn your first badge.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {badges.slice(0, 5).map((badge) => (
            <li key={badge.id} className="flex items-start gap-3">
              {badge.icon_url ? (
                <img src={badge.icon_url} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                  <Icon name="award" className="h-4 w-4" />
                </span>
              )}
              <div className="min-w-0">
                <p className="break-words text-sm font-medium text-brown-soft">{badge.name}</p>
                {badge.description && (
                  <p className="line-clamp-2 text-xs text-brown-muted" title={badge.description}>
                    {badge.description}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Mirrors the loaded layout so nothing shifts when data arrives. */
function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading your dashboard</span>
      <Card padded={false} className="overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          <Skeleton className="aspect-video rounded-none sm:aspect-auto sm:h-44 sm:w-64 sm:shrink-0" />
          <div className="flex flex-1 flex-col justify-between gap-4 p-5">
            <div className="space-y-2">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/3" />
            </div>
            <Skeleton className="h-2 w-full" />
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="space-y-2 p-4">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-12" />
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Skeleton className="mb-3 h-5 w-32" />
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <Card key={i} padded={false} className="overflow-hidden">
                <Skeleton className="aspect-[16/9] rounded-none" />
                <div className="space-y-2 p-4">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-2 w-full" />
                </div>
              </Card>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <Card className="space-y-3">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-24 w-full" />
          </Card>
          <Card className="space-y-3">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-8 w-full" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function LearnerDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);
  const [certificates, setCertificates] = useState([]);
  const [stats, setStats] = useState(null);
  const [badges, setBadges] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [myCourses, certs, summary, earned, days] = await Promise.all([
        learnerService.getMyCourses(),
        learnerService.getCertificates().catch(() => []),
        learnerService.getGamification().catch(() => null),
        // null marks a failed side request so its panel can say so instead of looking empty.
        learnerService.getBadges(true).catch(() => null),
        learnerService.getActivity(14).catch(() => null),
      ]);
      setCourses(myCourses);
      setCertificates(certs);
      setStats(summary);
      setBadges(earned);
      setActivity(days ? days.slice(-14) : null);
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const firstName = (user?.full_name || '').split(' ')[0];
  const loading = courses === null;
  const list = courses || [];
  const inProgress = list.filter((c) => !c.isCompleted && c.progressPercent < 100);
  const completed = list.filter((c) => c.isCompleted || c.progressPercent >= 100);
  const resume = inProgress[0];
  const streak = stats?.learning_streak?.current ?? 0;

  let subtitle = 'Find a course to get started.';
  if (error) subtitle = 'We couldn’t load your courses.';
  else if (resume) subtitle = 'Here’s where you left off.';
  else if (list.length) subtitle = 'You’re all caught up.';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-brown-soft">
            {greeting()}
            {firstName ? `, ${firstName}` : ''}
          </h1>
          {loading ? (
            <Skeleton className="mt-2 h-4 w-48" />
          ) : (
            <p className="mt-1 text-sm text-brown-muted">{subtitle}</p>
          )}
        </div>
        <Button to="/learner/courses" variant="secondary">
          <Icon name="search" className="h-4 w-4" /> Browse courses
        </Button>
      </div>

      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        // Without the course list the stats and panels would only show misleading zeros.
        <ErrorMessage message={error} onRetry={load} />
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="book" />}
            title="You haven't enrolled in any courses yet"
            description="Browse the catalog and enroll in a course. It'll show up here with your progress."
            action={<Button to="/learner/courses">Explore the catalog</Button>}
          />
        </Card>
      ) : (
        <>
          {resume && (
            <Card padded={false} className="overflow-hidden">
              <div className="flex flex-col sm:flex-row">
                <div className="aspect-video bg-mocha sm:aspect-auto sm:w-64 sm:shrink-0">
                  <CourseThumbnail course={resume} />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-brown-muted">Continue learning</p>
                    <h2 className="mt-1 break-words text-lg font-semibold text-brown-soft">{resume.title}</h2>
                    {resume.instructorName && <p className="text-sm text-brown-muted">{resume.instructorName}</p>}
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex-1">
                      <ProgressBar value={resume.progressPercent} label={`${resume.title} progress`} />
                      <p className="mt-1.5 text-xs tabular-nums text-brown-muted">
                        {resume.progressPercent}% complete
                        {resume.totalLectures > 0 &&
                          ` · ${resume.completedLectures} of ${resume.totalLectures} lectures`}
                      </p>
                    </div>
                    <Button to={`/learner/player/${resume.id}`}>
                      <Icon name="play" className="h-4 w-4" /> Resume
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="In progress" value={inProgress.length} />
            <StatCard label="Completed" value={completed.length} />
            <StatCard label="Certificates" value={certificates.length} />
            <StatCard
              label="Learning streak"
              value={`${streak} day${streak === 1 ? '' : 's'}`}
              hint={stats ? `${stats.total_points} points · level ${stats.level}` : undefined}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section className="lg:col-span-2" aria-labelledby="your-courses-heading">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="your-courses-heading" className="text-base font-semibold text-brown-soft">
                  Your courses
                </h2>
                {list.length > 4 && (
                  <Link
                    to="/learner/my-learning"
                    className={`text-sm font-medium text-burgundy hover:underline ${FOCUS_RING}`}
                  >
                    View all ({list.length})
                  </Link>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {list.slice(0, 4).map((course) => (
                  <LearnerCourseCard key={course.id} course={course} />
                ))}
              </div>
            </section>

            <aside className="space-y-6" aria-label="Activity and badges">
              <ActivityChart days={activity} onRetry={load} />
              <BadgesPanel badges={badges} earnedCount={stats ? stats.badges_earned : null} onRetry={load} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
