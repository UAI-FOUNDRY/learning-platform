import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { instructorService } from '../../services/instructorService';
import StatusBadge from '../../components/instructor/StatusBadge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import Skeleton from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';

const FOCUS_RING =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 focus-visible:ring-offset-2 focus-visible:ring-offset-mocha-surface';

const SHORTCUT_LINK = `flex items-center gap-2 rounded-md px-2 py-1.5 text-brown-soft hover:bg-mocha-surface ${FOCUS_RING}`;

/** Mirrors the loaded layout so nothing shifts when data arrives. */
function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading your dashboard</span>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="space-y-2 p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-20" />
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="space-y-4 lg:col-span-2">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-32 w-full" />
        </Card>
        <Card className="space-y-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </Card>
      </div>
      <Card padded={false}>
        <div className="border-b border-mocha-border px-5 py-3">
          <Skeleton className="h-4 w-28" />
        </div>
        <div className="space-y-3 px-5 py-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-5 w-full" />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function InstructorDashboard() {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [a, c] = await Promise.all([instructorService.getAnalytics(30), instructorService.getMyCourses(user.id)]);
      setAnalytics(a);
      setCourses(c);
    } catch (err) {
      setError(err.message);
      setAnalytics({ summary: {}, series: [], courses: [] });
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const loading = !analytics;
  const s = analytics?.summary || {};
  const series = analytics?.series || [];
  const newEnrollments = series.reduce((n, d) => n + (d.enrollments || 0), 0);
  const attention = courses.filter((c) => c.status === 'changes_requested' || c.status === 'rejected');
  const drafts = courses.filter((c) => c.status === 'draft');
  const rows = analytics?.courses || [];
  const firstName = (user?.full_name || '').split(' ')[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-brown-soft">Welcome back{firstName ? `, ${firstName}` : ''}</h1>
          <p className="mt-1 text-sm text-brown-muted">How your courses are doing over the last 30 days.</p>
        </div>
        <Button to="/instructor/courses/new">
          <Icon name="plus" className="h-4 w-4" /> New course
        </Button>
      </div>

      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        // Without the data the stats, chart and table would only show misleading zeros.
        <ErrorMessage message={error} onRetry={load} />
      ) : courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="book" />}
            title="Create your first course"
            description="Set up the basics, add sections and lectures, then submit it for review. It goes live once it's approved."
            action={<Button to="/instructor/courses/new">Get started</Button>}
          />
        </Card>
      ) : (
        <>
          {attention.length > 0 && (
            <Card className="border-amber-200 bg-amber-50">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <Icon name="alert" className="h-4 w-4 shrink-0" /> Needs your attention
              </h2>
              <ul className="mt-2 space-y-1.5">
                {attention.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 break-words text-amber-900">
                      {c.title} — {c.status === 'rejected' ? 'was rejected' : 'the reviewer asked for changes'}
                    </span>
                    <Link
                      to={`/instructor/courses/${c.id}/edit`}
                      className={`rounded-sm font-medium text-amber-900 underline underline-offset-2 ${FOCUS_RING}`}
                    >
                      Open<span className="sr-only"> {c.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Published courses"
              value={s.published_courses ?? 0}
              hint={`${s.courses ?? courses.length} in total`}
            />
            <StatCard
              label="Learners enrolled"
              value={s.total_enrollments ?? 0}
              hint={`${s.active_learners ?? 0} still in progress`}
            />
            <StatCard
              label="Completion rate"
              value={`${s.completion_rate ?? 0}%`}
              hint={`${s.completions ?? 0} completed`}
            />
            <StatCard
              label="Average rating"
              value={s.average_rating ? s.average_rating.toFixed(1) : '—'}
              hint={s.review_count ? `${s.review_count} review${s.review_count === 1 ? '' : 's'}` : 'No reviews yet'}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-semibold text-brown-soft">New enrollments</h2>
                <Link
                  to="/instructor/analytics"
                  className={`rounded-sm text-sm font-medium text-burgundy hover:underline ${FOCUS_RING}`}
                >
                  Full analytics
                </Link>
              </div>
              {newEnrollments === 0 ? (
                <div className="mt-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-mocha-border px-4 text-center text-sm text-brown-muted">
                  No new enrollments in the last 30 days.
                </div>
              ) : (
                <div className="mt-4">
                  <BarChart data={series} valueKey="enrollments" label="New enrollments in the last 30 days" />
                </div>
              )}
            </Card>
            <Card>
              <h2 className="text-sm font-semibold text-brown-soft">Shortcuts</h2>
              <ul className="mt-3 space-y-1 text-sm">
                <li>
                  <Link to="/instructor/submissions" className={SHORTCUT_LINK}>
                    <Icon name="inbox" className="h-4 w-4 shrink-0 text-brown-muted" /> Grade submissions
                  </Link>
                </li>
                <li>
                  <Link to="/instructor/courses" className={SHORTCUT_LINK}>
                    <Icon name="book" className="h-4 w-4 shrink-0 text-brown-muted" /> Manage courses
                  </Link>
                </li>
                {drafts[0] && (
                  <li>
                    <Link to={`/instructor/courses/${drafts[0].id}/curriculum`} className={SHORTCUT_LINK}>
                      <Icon name="edit" className="h-4 w-4 shrink-0 text-brown-muted" />
                      <span className="min-w-0 break-words">Continue “{drafts[0].title}”</span>
                    </Link>
                  </li>
                )}
              </ul>
            </Card>
          </div>

          <Card padded={false}>
            <div className="border-b border-mocha-border px-5 py-3">
              <h2 id="course-table-heading" className="text-sm font-semibold text-brown-soft">
                Your courses
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-labelledby="course-table-heading">
                <thead>
                  <tr className="text-left text-xs text-brown-muted">
                    <th scope="col" className="px-5 py-2 font-medium">
                      Course
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Learners
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-medium">
                      Completed
                    </th>
                    <th scope="col" className="px-5 py-2 text-right font-medium">
                      Rating
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr className="border-t border-mocha-border/70">
                      <td colSpan={5} className="px-5 py-6 text-center text-brown-muted">
                        Course numbers will appear here once your courses have activity.
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.course_id} className="border-t border-mocha-border/70">
                        <th scope="row" className="min-w-[12rem] px-5 py-2.5 text-left font-normal">
                          <Link
                            to={`/instructor/courses/${r.course_id}/edit`}
                            className={`rounded-sm text-brown-soft hover:text-burgundy ${FOCUS_RING}`}
                          >
                            {r.title}
                          </Link>
                        </th>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-brown-soft">{r.enrollments}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-brown-soft">{r.completion_rate}%</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-brown-soft">
                          {r.average_rating ? r.average_rating.toFixed(1) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
