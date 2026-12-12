import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { learnerService } from '../../services/learnerService';
import LearnerCourseCard from '../../components/learner/LearnerCourseCard';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { timeOf } from '../../utils/formatDate';

const FILTERS = [
  ['all', 'All'],
  ['in-progress', 'In progress'],
  ['not-started', 'Not started'],
  ['completed', 'Completed'],
];

const SORTS = {
  recent: (a, b) => timeOf(b.lastAccessedAt) - timeOf(a.lastAccessedAt),
  title: (a, b) => a.title.localeCompare(b.title),
  progress: (a, b) => b.progressPercent - a.progressPercent,
};

function matchesFilter(course, filter) {
  const done = course.isCompleted || course.progressPercent >= 100;
  if (filter === 'completed') return done;
  if (filter === 'in-progress') return !done && course.progressPercent > 0;
  if (filter === 'not-started') return course.progressPercent === 0 && !done;
  return true;
}

export default function MyLearning() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('recent');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setCourses(await learnerService.getMyCourses());
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (courses || [])
      .filter((c) => matchesFilter(c, filter))
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.instructorName.toLowerCase().includes(q))
      .sort(SORTS[sort]);
  }, [courses, filter, sort, query]);

  if (courses === null) return <Loader fullPage />;

  return (
    <PageContainer title="My learning" subtitle="Every course you're enrolled in.">
      <ErrorMessage message={error} onRetry={load} />

      {courses.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="book" />}
            title="No courses yet"
            description="Courses you enroll in will appear here."
            action={<Button to="/learner/courses">Browse courses</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-1 rounded-lg bg-white p-1 text-sm shadow-sm ring-1 ring-mocha-border">
              {FILTERS.map(([value, label]) => {
                const count = courses.filter((c) => matchesFilter(c, value)).length;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setFilter(value)}
                    className={`rounded-md px-3 py-1.5 ${filter === value ? 'bg-burgundy text-white' : 'text-brown-muted hover:text-brown-soft'}`}
                  >
                    {label} <span className="opacity-70">({count})</span>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1 lg:w-64 lg:flex-none">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your courses"
                  aria-label="Search your courses"
                  className="w-full rounded-lg border border-mocha-border bg-white py-2 pl-9 pr-3 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort courses"
                className="rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none"
              >
                <option value="recent">Recently opened</option>
                <option value="progress">Most progress</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>
          </div>

          {visible.length === 0 ? (
            <Card>
              <EmptyState title="No courses match" description="Try a different filter or search." />
            </Card>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((course) => (
                <LearnerCourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </>
      )}
    </PageContainer>
  );
}
