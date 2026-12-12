import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import { Table, TH, TD, TR, selectClass } from '../../components/admin/Table';
import { formatRelativeTime } from '../../utils/formatDate';

const PERIODS = [
  [30, 'Last 30 days'],
  [90, 'Last 90 days'],
  [365, 'Last year'],
];
const TARGET_LABELS = {
  course: 'Course',
  review: 'Review',
  qa_question: 'Question',
  qa_answer: 'Answer',
  user: 'User',
};
const STATUS_TONES = { open: 'warning', reviewing: 'info', resolved: 'success', dismissed: 'neutral' };

function Analytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    adminService
      .getPlatformAnalytics(days)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [days]);

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loader />;
  const t = data.totals_in_period || {};

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          aria-label="Period"
          className={selectClass}
        >
          {PERIODS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="New users" value={t.new_users ?? 0} />
        <StatCard label="Enrollments" value={t.enrollments ?? 0} />
        <StatCard label="Completions" value={t.completions ?? 0} />
        <StatCard label="Certificates" value={t.certificates ?? 0} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-sm font-semibold text-brown-soft">Enrollments per day</h2>
          <div className="mt-4">
            <BarChart data={data.series || []} valueKey="enrollments" label="Enrollments" />
          </div>
        </Card>
        <Card>
          <h2 className="text-sm font-semibold text-brown-soft">Completions per day</h2>
          <div className="mt-4">
            <BarChart data={data.series || []} valueKey="completions" label="Completions" color="bg-emerald-600/70" />
          </div>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card padded={false}>
          <h2 className="px-4 pt-4 text-sm font-semibold text-brown-soft">Most popular courses</h2>
          <Table>
            <thead>
              <tr>
                <TH>Course</TH>
                <TH align="right">Learners</TH>
                <TH align="right">Completed</TH>
              </tr>
            </thead>
            <tbody>
              {(data.top_courses || []).map((c) => (
                <TR key={c.course_id}>
                  <TD>{c.title}</TD>
                  <TD align="right">{c.enrollments}</TD>
                  <TD align="right">{c.completion_rate}%</TD>
                </TR>
              ))}
              {!data.top_courses?.length && (
                <TR>
                  <TD className="text-brown-muted">No published courses yet.</TD>
                </TR>
              )}
            </tbody>
          </Table>
        </Card>
        <Card padded={false}>
          <h2 className="px-4 pt-4 text-sm font-semibold text-brown-soft">Categories</h2>
          <Table>
            <thead>
              <tr>
                <TH>Category</TH>
                <TH align="right">Courses</TH>
                <TH align="right">Enrollments</TH>
              </tr>
            </thead>
            <tbody>
              {(data.categories || []).map((c) => (
                <TR key={c.category_id}>
                  <TD>{c.name}</TD>
                  <TD align="right">{c.courses}</TD>
                  <TD align="right">{c.enrollments}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>
      {data.top_instructors?.length > 0 && (
        <Card padded={false}>
          <h2 className="px-4 pt-4 text-sm font-semibold text-brown-soft">Top instructors</h2>
          <Table>
            <thead>
              <tr>
                <TH>Instructor</TH>
                <TH align="right">Published courses</TH>
                <TH align="right">Learners</TH>
              </tr>
            </thead>
            <tbody>
              {data.top_instructors.map((i) => (
                <TR key={i.instructor_id}>
                  <TD>{i.name}</TD>
                  <TD align="right">{i.courses}</TD>
                  <TD align="right">{i.enrollments}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}

function Moderation() {
  const [status, setStatus] = useState('open');
  const [reports, setReports] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setReports(await adminService.getContentReports({ status: status || undefined, limit: 100 }));
    } catch (err) {
      setError(err.message);
      setReports([]);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const resolve = async (nextStatus, action = 'none') => {
    setSaving(true);
    try {
      await adminService.resolveContentReport(active.id, {
        status: nextStatus,
        action,
        resolution_note: note.trim() || null,
      });
      setActive(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const canModerateContent = active && active.target_type !== 'user' && active.target_type !== 'course';
  const isHidden = active?.target_status && active.target_status !== 'visible';

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className={selectClass}>
          <option value="open">Open</option>
          <option value="reviewing">Reviewing</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
          <option value="">All</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false}>
        {reports === null ? (
          <Loader />
        ) : reports.length === 0 ? (
          <EmptyState title="No reports here" description="Content flagged by users will show up in this list." />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Reported</TH>
                <TH>Reason</TH>
                <TH>By</TH>
                <TH>Status</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <TR key={r.id}>
                  <TD className="max-w-sm">
                    <p className="text-xs text-brown-muted">{TARGET_LABELS[r.target_type] || r.target_type}</p>
                    <p className="truncate">{r.target_preview || r.target_id}</p>
                  </TD>
                  <TD className="capitalize">{r.reason}</TD>
                  <TD className="whitespace-nowrap text-brown-muted">
                    {r.reporter_name || '—'} · {formatRelativeTime(r.created_at)}
                  </TD>
                  <TD>
                    <Badge tone={STATUS_TONES[r.status]}>{r.status}</Badge>
                  </TD>
                  <TD align="right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setNote(r.resolution_note || '');
                        setActive(r);
                      }}
                    >
                      Review
                    </Button>
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal isOpen={Boolean(active)} onClose={() => setActive(null)} title="Content report" size="lg">
        {active && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-mocha-surface p-3">
              <p className="text-xs text-brown-muted">
                {TARGET_LABELS[active.target_type]} · currently {active.target_status || 'visible'}
              </p>
              <p className="mt-1 whitespace-pre-line text-brown-soft">
                {active.target_preview || '(no preview available)'}
              </p>
            </div>
            <p>
              <span className="text-brown-muted">Reason:</span> <span className="capitalize">{active.reason}</span>
            </p>
            {active.details && <p className="whitespace-pre-line text-brown-soft">{active.details}</p>}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Note about your decision (optional)"
              aria-label="Resolution note"
              className="w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
            />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => resolve('dismissed')} disabled={saving}>
                Dismiss
              </Button>
              {canModerateContent && (
                <>
                  {isHidden ? (
                    <Button variant="secondary" onClick={() => resolve('resolved', 'restore')} disabled={saving}>
                      Restore content
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={() => resolve('resolved', 'hide')} disabled={saving}>
                      Hide content
                    </Button>
                  )}
                  <Button variant="danger" onClick={() => resolve('resolved', 'remove')} disabled={saving}>
                    Remove content
                  </Button>
                </>
              )}
              <Button onClick={() => resolve('resolved')} loading={saving}>
                Mark resolved
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function Reports() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'moderation' ? 'moderation' : 'analytics';

  return (
    <PageContainer title="Reports">
      <div className="mb-6 flex gap-1 border-b border-mocha-border">
        {[
          ['analytics', 'Platform analytics'],
          ['moderation', 'Content reports'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setSearchParams(value === 'analytics' ? {} : { tab: value })}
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
      {tab === 'analytics' ? <Analytics /> : <Moderation />}
    </PageContainer>
  );
}
