import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { learnerService } from '../../services/learnerService';
import PageContainer from '../../components/layout/PageContainer';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { levelLabel } from '../../utils/constants';
import { formatRelativeTime } from '../../utils/formatDate';

export default function Wishlist() {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setItems(await learnerService.getWishlist());
    } catch (err) {
      setError(err.message);
      setItems([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const remove = async (courseId) => {
    setBusyId(courseId);
    try {
      await learnerService.removeFromWishlist(courseId);
      setItems((list) => list.filter((c) => c.id !== courseId));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const enroll = async (courseId) => {
    setBusyId(courseId);
    setError('');
    try {
      await learnerService.enroll(courseId);
      await learnerService.removeFromWishlist(courseId).catch(() => {});
      navigate(`/learner/player/${courseId}`);
    } catch (err) {
      // Already enrolled: just open the course.
      if (err.status === 409) navigate(`/learner/player/${courseId}`);
      else setError(err.message);
      setBusyId(null);
    }
  };

  if (items === null) return <Loader fullPage />;

  return (
    <PageContainer title="Wishlist" subtitle="Courses you've saved for later.">
      <ErrorMessage message={error} onRetry={load} />
      {items.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="heart" />}
            title="Your wishlist is empty"
            description="Save courses from the catalog to come back to them later."
            action={<Button to="/learner/courses">Browse courses</Button>}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {items.map((course) => (
            <li key={course.id}>
              <Card padded={false} className="flex flex-col overflow-hidden sm:flex-row">
                <Link
                  to={`/learner/courses/${course.id}`}
                  className="aspect-video bg-mocha sm:aspect-auto sm:w-48 sm:shrink-0"
                >
                  <CourseThumbnail course={course} />
                </Link>
                <div className="flex flex-1 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <Link
                      to={`/learner/courses/${course.id}`}
                      className="font-medium text-brown-soft hover:text-burgundy"
                    >
                      {course.title}
                    </Link>
                    {course.subtitle && (
                      <p className="mt-0.5 text-sm text-brown-muted line-clamp-2">{course.subtitle}</p>
                    )}
                    <p className="mt-1 text-xs text-cosmic-dark">
                      {[levelLabel(course.level), course.savedAt && `Saved ${formatRelativeTime(course.savedAt)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="ghost" size="sm" onClick={() => remove(course.id)} disabled={busyId === course.id}>
                      Remove
                    </Button>
                    <Button size="sm" onClick={() => enroll(course.id)} loading={busyId === course.id}>
                      Enroll
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}
