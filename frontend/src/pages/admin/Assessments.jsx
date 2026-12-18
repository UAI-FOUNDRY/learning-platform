import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import StatCard from '../../components/common/StatCard';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import { Table, TH, TD, TR, selectClass } from '../../components/admin/Table';

/** Quiz and assignment results for one course, so admins can spot problems. */
export default function Assessments() {
  const [courses, setCourses] = useState(null);
  const [courseId, setCourseId] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminService
      .getCourses({ status: 'published' })
      .then((list) => {
        setCourses(list);
        if (list[0]) setCourseId(list[0].id);
      })
      .catch((err) => {
        setError(err.message);
        setCourses([]);
      });
  }, []);

  useEffect(() => {
    if (!courseId) return;
    setData(null);
    setError('');
    adminService
      .getCourseAnalytics(courseId, 365)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [courseId]);

  if (courses === null) return <Loader fullPage />;

  const quizzes = data?.quizzes || [];
  const assignments = data?.assignments || [];

  return (
    <PageContainer title="Assessments" subtitle="Quiz scores and assignment grading for each published course.">
      <ErrorMessage message={error} />
      {courses.length === 0 ? (
        <Card>
          <EmptyState title="No published courses yet" />
        </Card>
      ) : (
        <div className="space-y-6">
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            aria-label="Course"
            className={`${selectClass} w-full max-w-md`}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          {!data ? (
            !error && <Loader />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard label="Quizzes" value={quizzes.length} />
                <StatCard label="Quiz attempts" value={quizzes.reduce((n, q) => n + q.attempts, 0)} />
                <StatCard label="Assignments" value={assignments.length} />
                <StatCard label="Waiting for grading" value={assignments.reduce((n, a) => n + a.pending_grading, 0)} />
              </div>

              <Card padded={false}>
                <h2 className="px-4 pt-4 text-sm font-semibold text-brown-soft">Quizzes</h2>
                {quizzes.length ? (
                  <Table>
                    <thead>
                      <tr>
                        <TH>Quiz</TH>
                        <TH align="right">Learners</TH>
                        <TH align="right">Attempts</TH>
                        <TH align="right">Average</TH>
                        <TH align="right">Pass rate</TH>
                      </tr>
                    </thead>
                    <tbody>
                      {quizzes.map((q) => (
                        <TR key={q.quiz_id}>
                          <TD>{q.title}</TD>
                          <TD align="right">{q.learners}</TD>
                          <TD align="right">{q.attempts}</TD>
                          <TD align="right">{q.average_score != null ? `${q.average_score}%` : '—'}</TD>
                          <TD
                            align="right"
                            className={q.attempts && q.pass_rate < 50 ? 'font-medium text-amber-800' : ''}
                          >
                            {q.pass_rate}%
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <p className="px-4 pb-4 pt-2 text-sm text-brown-muted">This course has no quizzes.</p>
                )}
              </Card>

              <Card padded={false}>
                <h2 className="px-4 pt-4 text-sm font-semibold text-brown-soft">Assignments</h2>
                {assignments.length ? (
                  <Table>
                    <thead>
                      <tr>
                        <TH>Assignment</TH>
                        <TH align="right">Submissions</TH>
                        <TH align="right">Graded</TH>
                        <TH align="right">Waiting</TH>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((a) => (
                        <TR key={a.assignment_id}>
                          <TD>{a.title}</TD>
                          <TD align="right">{a.submissions}</TD>
                          <TD align="right">{a.graded}</TD>
                          <TD align="right" className={a.pending_grading ? 'font-medium text-amber-800' : ''}>
                            {a.pending_grading}
                          </TD>
                        </TR>
                      ))}
                    </tbody>
                  </Table>
                ) : (
                  <p className="px-4 pb-4 pt-2 text-sm text-brown-muted">This course has no assignments.</p>
                )}
              </Card>
              <p className="text-xs text-brown-muted">
                Figures cover the last 12 months.{' '}
                <Link to={`/admin/review/${courseId}`} className="text-burgundy hover:underline">
                  Open the course
                </Link>{' '}
                to see its content.
              </p>
            </>
          )}
        </div>
      )}
    </PageContainer>
  );
}
