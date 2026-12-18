import React, { useCallback, useEffect, useState } from 'react';
import { instructorService } from '../../services/instructorService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import BarChart from '../../components/common/BarChart';
import ProgressBar from '../../components/common/ProgressBar';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';

const PERIODS = [
  [30, 'Last 30 days'],
  [90, 'Last 90 days'],
  [365, 'Last year'],
];

function CourseBreakdown({ courseId, days }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    setError('');
    instructorService
      .getCourseAnalytics(courseId, days)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [courseId, days]);

  if (error) return <ErrorMessage message={error} />;
  if (!data) return <Loader />;

  const s = data.summary || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Enrolled" value={s.enrollments ?? 0} />
        <StatCard label="Average progress" value={`${Math.round(s.average_progress_percent ?? 0)}%`} />
        <StatCard label="Completion rate" value={`${s.completion_rate ?? 0}%`} />
        <StatCard label="Certificates issued" value={s.certificates_issued ?? 0} />
      </div>

      {(data.lectures || []).length > 0 && (
        <Card>
          <h3 className="text-sm font-semibold text-brown-soft">Where learners stop</h3>
          <p className="mt-0.5 text-xs text-brown-muted">Share of enrolled learners who finished each lecture.</p>
          <ul className="mt-4 space-y-3">
            {data.lectures.map((l) => (
              <li key={l.lecture_id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="truncate text-brown-soft">
                    <span className="text-brown-muted">{l.section_title} · </span>
                    {l.title}
                  </span>
                  <span className="shrink-0 text-brown-muted">{l.completion_rate}%</span>
                </div>
                <ProgressBar value={l.completion_rate} className="mt-1" label={l.title} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {(data.quizzes || []).length > 0 && (
        <Card padded={false}>
          <h3 className="px-5 pt-4 text-sm font-semibold text-brown-soft">Quizzes</h3>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-brown-muted">
                  <th className="px-5 py-2 font-medium">Quiz</th>
                  <th className="px-3 py-2 text-right font-medium">Attempts</th>
                  <th className="px-3 py-2 text-right font-medium">Average</th>
                  <th className="px-5 py-2 text-right font-medium">Pass rate</th>
                </tr>
              </thead>
              <tbody>
                {data.quizzes.map((q) => (
                  <tr key={q.quiz_id} className="border-t border-mocha-border/70">
                    <td className="px-5 py-2.5 text-brown-soft">{q.title}</td>
                    <td className="px-3 py-2.5 text-right">{q.attempts}</td>
                    <td className="px-3 py-2.5 text-right">{q.average_score != null ? `${q.average_score}%` : '—'}</td>
                    <td className="px-5 py-2.5 text-right">{q.pass_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export default function InstructorAnalytics() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await instructorService.getAnalytics(days));
    } catch (err) {
      setError(err.message);
      setData({ summary: {}, series: [], courses: [] });
    }
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return <Loader fullPage />;
  const s = data.summary || {};
  const courses = data.courses || [];

  return (
    <PageContainer
      title="Analytics"
      actions={
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          aria-label="Period"
          className="rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm"
        >
          {PERIODS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      }
    >
      <div className="space-y-6">
        <ErrorMessage message={error} onRetry={load} />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Learners enrolled" value={s.total_enrollments ?? 0} />
          <StatCard label="Completions" value={s.completions ?? 0} hint={`${s.completion_rate ?? 0}% of learners`} />
          <StatCard label="Certificates issued" value={s.certificates_issued ?? 0} />
          <StatCard
            label="Average rating"
            value={s.average_rating ? s.average_rating.toFixed(1) : '—'}
            hint={`${s.review_count ?? 0} reviews`}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-sm font-semibold text-brown-soft">New enrollments</h2>
            <div className="mt-4">
              <BarChart data={data.series || []} valueKey="enrollments" label="New enrollments" />
            </div>
          </Card>
          <Card>
            <h2 className="text-sm font-semibold text-brown-soft">Completions</h2>
            <div className="mt-4">
              <BarChart data={data.series || []} valueKey="completions" label="Completions" color="bg-emerald-600/70" />
            </div>
          </Card>
        </div>

        {courses.length === 0 ? (
          <Card>
            <EmptyState title="No courses yet" description="Analytics appear once you have courses with learners." />
          </Card>
        ) : (
          <Card>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-sm font-semibold text-brown-soft">Course breakdown</h2>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                aria-label="Course"
                className="rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm"
              >
                <option value="">Choose a course…</option>
                {courses.map((c) => (
                  <option key={c.course_id} value={c.course_id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5">
              {courseId ? (
                <CourseBreakdown courseId={courseId} days={days} />
              ) : (
                <p className="text-sm text-brown-muted">Pick a course to see lecture completion and quiz results.</p>
              )}
            </div>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
