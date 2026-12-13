import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { personalizationService } from '../../services/personalizationService';
import PageContainer from '../../components/layout/PageContainer';
import CourseThumbnail from '../../components/course/CourseThumbnail';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';

const TYPES = {
  course: { label: 'Course', icon: 'book', action: 'View course', to: (id) => `/learner/courses/${id}` },
  coding_exercise: {
    label: 'Coding practice',
    icon: 'code',
    action: 'Start practice',
    to: (id) => `/learner/coding/${id}`,
  },
  learning_path: { label: 'Learning path', icon: 'compass', action: 'View path', to: () => '/learner/growth' },
};

export default function Recommendations() {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async (refresh = false) => {
    setError('');
    if (refresh) setRefreshing(true);
    try {
      setItems(await personalizationService.getRecommendations(refresh));
    } catch (err) {
      setError(err.message);
      setItems((current) => current ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const open = (item) => {
    const type = TYPES[item.item_type];
    if (!type) return;
    // Recording the click is best-effort; never block navigation on it.
    personalizationService.clickRecommendation(item.id).catch(() => {});
    navigate(type.to(item.item_id));
  };

  const dismiss = async (item) => {
    setBusyId(item.id);
    try {
      await personalizationService.dismissRecommendation(item.id);
      setItems((list) => list.filter((r) => r.id !== item.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PageContainer
      title="Recommended for you"
      subtitle="Picked from your progress, weak topics, learning paths and wishlist."
      actions={
        <Button variant="secondary" onClick={() => load(true)} loading={refreshing} disabled={items === null}>
          Refresh suggestions
        </Button>
      }
    >
      {items === null ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading recommendations">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-3">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          <ErrorMessage message={error} onRetry={() => load()} />
          {items.length === 0 && !error ? (
            <Card>
              <EmptyState
                icon={<Icon name="sparkles" />}
                title="No suggestions yet"
                description="Enroll in a course or take a quiz, and we'll suggest what to learn next."
                action={<Button to="/learner/courses">Browse courses</Button>}
              />
            </Card>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {items.map((item) => {
                const type = TYPES[item.item_type] || { label: item.item_type, icon: 'star', action: 'Open' };
                return (
                  <li key={item.id}>
                    <Card padded={false} className="flex h-full flex-col overflow-hidden">
                      {item.item_type === 'course' ? (
                        <CourseThumbnail
                          course={{ id: item.item_id, title: item.title, thumbnail_url: item.thumbnail_url }}
                          className="aspect-video w-full"
                        />
                      ) : (
                        <div className="flex aspect-video w-full items-center justify-center bg-mocha-surface text-burgundy">
                          <Icon name={type.icon} className="h-10 w-10" />
                        </div>
                      )}
                      <div className="flex flex-1 flex-col gap-2 p-4">
                        <Badge tone="brand" className="w-fit">
                          {type.label}
                        </Badge>
                        <h2 className="font-semibold text-brown-soft line-clamp-2">{item.title}</h2>
                        {item.reason && <p className="text-sm text-brown-muted">{item.reason}</p>}
                        <div className="mt-auto flex flex-wrap gap-2 pt-2">
                          {type.to && (
                            <Button size="sm" onClick={() => open(item)}>
                              {type.action}
                              <span className="sr-only">: {item.title}</span>
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => dismiss(item)} loading={busyId === item.id}>
                            Not interested<span className="sr-only"> in {item.title}</span>
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </PageContainer>
  );
}
