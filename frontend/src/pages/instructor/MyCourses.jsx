import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { instructorService } from '../../services/instructorService';
import PageContainer from '../../components/layout/PageContainer';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import StatusBadge from '../../components/instructor/StatusBadge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Icon from '../../components/common/Icon';
import { COURSE_STATUS_LABELS } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatDate';

const FILTERS = ['all', 'draft', 'pending_review', 'changes_requested', 'published', 'rejected'];

export default function MyCourses() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setCourses(await instructorService.getMyCourses(user.id));
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const map = { all: courses?.length || 0 };
    (courses || []).forEach((c) => {
      map[c.status] = (map[c.status] || 0) + 1;
    });
    return map;
  }, [courses]);

  const visible = (courses || []).filter((c) => filter === 'all' || c.status === filter);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await instructorService.deleteCourse(toDelete.id);
      setCourses((list) => list.filter((c) => c.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (courses === null) return <Loader fullPage />;

  return (
    <PageContainer
      title="My courses"
      actions={
        <Button to="/instructor/courses/new">
          <Icon name="plus" className="h-4 w-4" /> New course
        </Button>
      }
    >
      <ErrorMessage message={error} onRetry={load} />

      {courses.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="book" />}
            title="You haven't created a course yet"
            description="Start with the basics: a title and a category. You can add lectures, quizzes and assignments next."
            action={<Button to="/instructor/courses/new">Create your first course</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="mb-5 flex flex-wrap gap-1">
            {FILTERS.filter((f) => f === 'all' || counts[f]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  filter === f
                    ? 'bg-burgundy text-white'
                    : 'bg-white text-brown-muted ring-1 ring-mocha-border hover:text-brown-soft'
                }`}
              >
                {f === 'all' ? 'All' : COURSE_STATUS_LABELS[f]} ({counts[f] || 0})
              </button>
            ))}
          </div>

          <Card padded={false}>
            <ul className="divide-y divide-mocha-border">
              {visible.map((course) => (
                <li key={course.id} className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <Link
                    to={`/instructor/courses/${course.id}/edit`}
                    className="aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-mocha sm:w-40"
                  >
                    <CourseThumbnail course={course} />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/instructor/courses/${course.id}/edit`}
                        className="font-medium text-brown-soft hover:text-burgundy"
                      >
                        {course.title}
                      </Link>
                      <StatusBadge status={course.status} />
                    </div>
                    <p className="mt-1 text-sm text-brown-muted">
                      {[course.categoryName, course.updated_at && `Updated ${formatRelativeTime(course.updated_at)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {course.status === 'changes_requested' && course.review_feedback && (
                      <p className="mt-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 line-clamp-2">
                        Reviewer: {course.review_feedback}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button to={`/instructor/courses/${course.id}/curriculum`} variant="secondary" size="sm">
                      Curriculum
                    </Button>
                    <Button to={`/instructor/courses/${course.id}/edit`} variant="secondary" size="sm">
                      Edit
                    </Button>
                    {course.status !== 'published' && course.status !== 'pending_review' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setToDelete(course)}
                        aria-label={`Delete ${course.title}`}
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete this course?"
        message={`"${toDelete?.title}" and all of its sections, lectures and quizzes will be deleted. This can't be undone.`}
        confirmLabel="Delete course"
      />
    </PageContainer>
  );
}
