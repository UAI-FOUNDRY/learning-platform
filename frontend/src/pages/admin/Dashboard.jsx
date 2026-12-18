import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import { courseService } from '../../services/courseService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import Button from '../../components/common/Button';
import Skeleton from '../../components/common/Skeleton';
import ErrorMessage from '../../components/common/ErrorMessage';
import { formatRelativeTime } from '../../utils/formatDate';
import { auditText } from '../../utils/auditText';

const FOCUS_RING =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 focus-visible:ring-offset-2 focus-visible:ring-offset-mocha-surface';

/** Small inline message for a panel whose own request failed. */
function PanelError({ what, onRetry }) {
  return (
    <p className="px-5 py-6 text-sm text-brown-muted">
      Couldn&apos;t load {what}.{' '}
      <button
        type="button"
        onClick={onRetry}
        className={`rounded-sm font-medium text-burgundy underline underline-offset-2 ${FOCUS_RING}`}
      >
        Try again
      </button>
    </p>
  );
}

function ChartCard({ title, total, series, valueKey, color, emptyText }) {
  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-brown-soft">{title}</h2>
        <span className="text-xs tabular-nums text-brown-muted">{total} in 30 days</span>
      </div>
      {total === 0 ? (
        <div className="mt-4 flex h-32 items-center justify-center rounded-lg border border-dashed border-mocha-border px-4 text-center text-sm text-brown-muted">
          {emptyText}
        </div>
      ) : (
        <div className="mt-4">
          <BarChart data={series} valueKey={valueKey} label={`${title} in the last 30 days`} color={color} />
        </div>
      )}
    </Card>
  );
}

function PanelHeader({ title, to, linkLabel }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-mocha-border px-5 py-3">
      <h2 className="text-sm font-semibold text-brown-soft">{title}</h2>
      <Link to={to} className={`rounded-sm text-sm font-medium text-burgundy hover:underline ${FOCUS_RING}`}>
        All<span className="sr-only"> {linkLabel}</span>
      </Link>
    </div>
  );
}

/** Mirrors the loaded layout so nothing shifts when data arrives. */
function DashboardSkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">Loading the dashboard</span>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Card key={i} className="space-y-2 p-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-3 w-28" />
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i} className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-32 w-full" />
          </Card>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[0, 1].map((i) => (
          <Card key={i} padded={false}>
            <div className="border-b border-mocha-border px-5 py-3">
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="space-y-3 px-5 py-4">
              {[0, 1, 2].map((j) => (
                <Skeleton key={j} className="h-5 w-full" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [pending, setPending] = useState([]);
  const [activity, setActivity] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [o, a, p, logs] = await Promise.all([
        adminService.getOverview(),
        adminService.getPlatformAnalytics(30).catch(() => null),
        // null marks a failed side request so its panel can say so instead of looking empty.
        courseService.getPendingCourses({ limit: 5 }).catch(() => null),
        adminService.getAuditLogs({ limit: 8 }).catch(() => null),
      ]);
      setOverview(o);
      setAnalytics(a);
      setPending(p);
      setActivity(logs);
    } catch (err) {
      setError(err.message);
      setOverview({});
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loading = !overview;
  const users = overview?.users || {};
  const courses = overview?.courses || {};
  const enrollments = overview?.enrollments || {};
  const period = analytics?.totals_in_period || {};
  const series = analytics?.series || [];

  return (
    <PageContainer title="Dashboard" subtitle="The state of the platform right now.">
      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        // Without the overview every number on the page would be a misleading zero.
        <ErrorMessage message={error} onRetry={load} />
      ) : (
        <div className="space-y-6">
          {(courses.pending_review > 0 || overview.open_reports > 0) && (
            <div className="flex flex-wrap gap-3">
              {courses.pending_review > 0 && (
                <Link
                  to="/admin/approvals"
                  className={`rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm text-sky-900 hover:bg-sky-100 ${FOCUS_RING}`}
                >
                  {courses.pending_review} course{courses.pending_review === 1 ? '' : 's'} waiting for review{' '}
                  <span aria-hidden="true">→</span>
                </Link>
              )}
              {overview.open_reports > 0 && (
                <Link
                  to="/admin/reports?tab=moderation"
                  className={`rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 hover:bg-amber-100 ${FOCUS_RING}`}
                >
                  {overview.open_reports} open content report{overview.open_reports === 1 ? '' : 's'}{' '}
                  <span aria-hidden="true">→</span>
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard
              label="Users"
              value={users.total ?? 0}
              hint={`${users.by_role?.learner ?? 0} learners · ${users.by_role?.instructor ?? 0} instructors`}
            />
            <StatCard
              label="Published courses"
              value={courses.by_status?.published ?? 0}
              hint={`${courses.total ?? 0} courses in total`}
            />
            <StatCard
              label="Enrollments"
              value={enrollments.total ?? 0}
              hint={`${enrollments.completed ?? 0} completed`}
            />
            <StatCard
              label="Certificates issued"
              value={overview.certificates_issued ?? 0}
              hint="Awarded for completed courses"
            />
          </div>

          {analytics ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <ChartCard
                title="New users"
                total={period.new_users ?? 0}
                series={series}
                valueKey="new_users"
                emptyText="No new sign-ups in the last 30 days."
              />
              <ChartCard
                title="Enrollments"
                total={period.enrollments ?? 0}
                series={series}
                valueKey="enrollments"
                color="bg-emerald-600/70"
                emptyText="No new enrollments in the last 30 days."
              />
            </div>
          ) : (
            <Card padded={false}>
              <PanelError what="the 30-day charts" onRetry={load} />
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card padded={false}>
              <PanelHeader title="Waiting for review" to="/admin/approvals" linkLabel="courses waiting for review" />
              {pending === null ? (
                <PanelError what="courses waiting for review" onRetry={load} />
              ) : pending.length === 0 ? (
                <p className="px-5 py-6 text-sm text-brown-muted">No courses are waiting.</p>
              ) : (
                <ul className="divide-y divide-mocha-border/70">
                  {pending.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-brown-soft">{c.title}</p>
                        <p className="text-xs text-brown-muted">
                          {c.instructorName}
                          {c.submitted_at && ` · submitted ${formatRelativeTime(c.submitted_at)}`}
                        </p>
                      </div>
                      <Button size="sm" variant="secondary" to={`/admin/review/${c.id}`} className="shrink-0">
                        Review<span className="sr-only"> {c.title}</span>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padded={false}>
              <PanelHeader title="Recent admin activity" to="/admin/activity-logs" linkLabel="admin activity" />
              {activity === null ? (
                <PanelError what="recent activity" onRetry={load} />
              ) : activity.length === 0 ? (
                <p className="px-5 py-6 text-sm text-brown-muted">Nothing recorded yet.</p>
              ) : (
                <ul className="divide-y divide-mocha-border/70">
                  {activity.map((log) => (
                    <li key={log.id} className="px-5 py-2.5 text-sm">
                      <span className="font-medium text-brown-soft">{log.actor_name || 'System'}</span>{' '}
                      <span className="text-brown-muted">{auditText(log.action)}</span>
                      <span className="block text-xs text-brown-muted">{formatRelativeTime(log.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
