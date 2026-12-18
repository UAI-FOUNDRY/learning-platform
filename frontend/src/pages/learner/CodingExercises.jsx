import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { codingService } from '../../services/codingService';
import { learnerService } from '../../services/learnerService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';

export const DIFFICULTY_TONE = { easy: 'success', medium: 'warning', hard: 'danger' };
export const LANGUAGE_LABELS = {
  python: 'Python',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
  java: 'Java',
  sql: 'SQL',
};

export default function CodingExercises() {
  const [groups, setGroups] = useState(null); // [{ course, exercises | null }]
  const [runner, setRunner] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setGroups(null);
    try {
      const [courses, runnerStatus] = await Promise.all([
        learnerService.getMyCourses(),
        codingService.getRunner().catch(() => null),
      ]);
      setRunner(runnerStatus);
      const lists = await Promise.all(courses.map((c) => codingService.listExercises(c.id).catch(() => null)));
      setGroups(courses.map((course, i) => ({ course, exercises: lists[i] })));
    } catch (err) {
      setError(err.message);
      setGroups([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const withExercises = (groups || []).filter((g) => g.exercises === null || g.exercises.length > 0);

  return (
    <PageContainer title="Coding practice" subtitle="Solve programming exercises from the courses you're taking.">
      {runner && !runner.available && (
        <Card className="flex items-start gap-3 border-amber-200 bg-amber-50">
          <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
          <p className="text-sm text-amber-900">
            Running code isn't set up on this platform yet. You can read the problems and save your code, but Run and
            Submit are turned off until an administrator connects a code runner.
          </p>
        </Card>
      )}

      {groups === null ? (
        <div className="space-y-4" role="status" aria-label="Loading exercises">
          {[0, 1].map((i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : withExercises.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="code" />}
            title="No coding exercises yet"
            description="When a course you're enrolled in adds coding exercises, they'll appear here."
            action={<Button to="/learner/courses">Browse courses</Button>}
          />
        </Card>
      ) : (
        withExercises.map(({ course, exercises }) => (
          <section key={course.id} aria-labelledby={`course-${course.id}`}>
            <h2 id={`course-${course.id}`} className="mb-3 text-lg font-semibold text-brown-soft">
              {course.title}
            </h2>
            <Card padded={false}>
              {exercises === null ? (
                <p className="p-4 text-sm text-brown-muted">
                  Couldn't load this course's exercises.{' '}
                  <button type="button" onClick={load} className="font-medium text-burgundy hover:underline">
                    Try again
                  </button>
                </p>
              ) : (
                <ul className="divide-y divide-mocha-border">
                  {exercises.map((ex) => (
                    <li key={ex.id}>
                      <Link
                        to={`/learner/coding/${ex.id}`}
                        className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-mocha-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burgundy/40"
                      >
                        <Icon
                          name={ex.solved ? 'checkCircle' : 'code'}
                          className={`h-5 w-5 shrink-0 ${ex.solved ? 'text-emerald-700' : 'text-brown-muted'}`}
                        />
                        <span className="min-w-0 flex-1 font-medium text-brown-soft">
                          {ex.title}
                          {ex.solved && <span className="sr-only"> (solved)</span>}
                        </span>
                        <Badge tone={DIFFICULTY_TONE[ex.difficulty] || 'neutral'}>{ex.difficulty}</Badge>
                        <Badge>{LANGUAGE_LABELS[ex.language] || ex.language}</Badge>
                        <span className="w-20 text-right text-sm tabular-nums text-brown-muted">
                          {ex.best_score != null ? `${ex.best_score}/${ex.max_score}` : `– /${ex.max_score}`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        ))
      )}
    </PageContainer>
  );
}
