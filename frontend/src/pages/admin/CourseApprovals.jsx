import React, { useCallback, useEffect, useState } from 'react';
import { courseService } from '../../services/courseService';
import PageContainer from '../../components/layout/PageContainer';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { formatDateTime, timeOf } from '../../utils/formatDate';

export default function CourseApprovals() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setCourses(await courseService.getPendingCourses({ limit: 100 }));
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (courses === null) return <Loader fullPage />;

  return (
    <PageContainer title="Course approvals" subtitle="Courses instructors have submitted. Oldest first.">
      <ErrorMessage message={error} onRetry={load} />
      {courses.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="checkCircle" />}
            title="The queue is empty"
            description="New submissions will appear here."
          />
        </Card>
      ) : (
        <Card padded={false}>
          <ul className="divide-y divide-mocha-border">
            {[...courses]
              .sort((a, b) => timeOf(a.submitted_at) - timeOf(b.submitted_at))
              .map((course) => (
                <li key={course.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <div className="aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-mocha sm:w-36">
                    <CourseThumbnail course={course} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-brown-soft">{course.title}</p>
                    <p className="mt-0.5 text-sm text-brown-muted">
                      {[course.instructorName, course.categoryName].filter(Boolean).join(' · ')}
                    </p>
                    {course.submitted_at && (
                      <p className="mt-1 text-xs text-cosmic-dark">Submitted {formatDateTime(course.submitted_at)}</p>
                    )}
                  </div>
                  <Button to={`/admin/review/${course.id}`}>Review</Button>
                </li>
              ))}
          </ul>
        </Card>
      )}
    </PageContainer>
  );
}
