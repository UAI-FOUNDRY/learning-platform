import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { announcementService } from '../../services/announcementService';
import { instructorService } from '../../services/instructorService';
import { learnerService } from '../../services/learnerService';
import { courseService } from '../../services/courseService';
import { useAuth } from '../../hooks/useAuth';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Input from '../../components/common/Input';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';
import { formatDateTime } from '../../utils/formatDate';

const AUDIENCE_LABELS = {
  course: 'Course',
  all: 'Everyone',
  learners: 'All learners',
  instructors: 'All instructors',
};

const SELECT_CLASS =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

function ComposeDialog({ isOpen, onClose, onCreated, isAdmin, courses }) {
  const [form, setForm] = useState({ title: '', body: '', audience: 'course', course_id: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm({ title: '', body: '', audience: isAdmin ? 'all' : 'course', course_id: courses[0]?.id || '' });
      setError('');
    }
  }, [isOpen, isAdmin, courses]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const needsCourse = form.audience === 'course';

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return setError('Add a title and a message.');
    if (needsCourse && !form.course_id) return setError('Choose a course.');
    setSaving(true);
    setError('');
    try {
      const created = await announcementService.create({
        title: form.title.trim(),
        body: form.body.trim(),
        audience: form.audience,
        course_id: needsCourse ? form.course_id : null,
      });
      onCreated(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New announcement"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="announcement-form" loading={saving}>
            Send announcement
          </Button>
        </>
      }
    >
      <form id="announcement-form" onSubmit={submit} className="space-y-4">
        <ErrorMessage message={error} />
        <div>
          <label htmlFor="ann-audience" className="mb-1 block text-sm font-medium text-brown-soft">
            Send to
          </label>
          <select id="ann-audience" className={SELECT_CLASS} value={form.audience} onChange={set('audience')}>
            {isAdmin && (
              <>
                <option value="all">Everyone</option>
                <option value="learners">All learners</option>
                <option value="instructors">All instructors</option>
              </>
            )}
            <option value="course">Learners of one course</option>
          </select>
        </div>
        {needsCourse && (
          <div>
            <label htmlFor="ann-course" className="mb-1 block text-sm font-medium text-brown-soft">
              Course
            </label>
            {courses.length ? (
              <select id="ann-course" className={SELECT_CLASS} value={form.course_id} onChange={set('course_id')}>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-brown-muted">You don't have any courses to announce to yet.</p>
            )}
          </div>
        )}
        <Input label="Title" value={form.title} onChange={set('title')} maxLength={255} required />
        <div>
          <label htmlFor="ann-body" className="mb-1 block text-sm font-medium text-brown-soft">
            Message
          </label>
          <textarea id="ann-body" rows={5} className={SELECT_CLASS} value={form.body} onChange={set('body')} required />
        </div>
        <p className="text-xs text-brown-muted">Every recipient also gets an in-app notification.</p>
      </form>
    </Modal>
  );
}

export default function Announcements() {
  const { user } = useAuth();
  const role = user?.role;
  const isAdmin = role === 'super_admin' || role === 'admin';
  const canPost = isAdmin || role === 'instructor' || role === 'professor';

  const [items, setItems] = useState(null);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    setItems(null);
    try {
      const [list, myCourses] = await Promise.all([
        announcementService.list(),
        isAdmin
          ? courseService
              .listCourses({ limit: 100 })
              .then((r) => r.courses)
              .catch(() => [])
          : canPost
            ? instructorService.getMyCourses(user.id).catch(() => [])
            : learnerService.getMyCourses().catch(() => []),
      ]);
      setItems(list);
      setCourses(myCourses);
    } catch (err) {
      setError(err.message);
    }
  }, [canPost, isAdmin, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const courseTitles = useMemo(() => Object.fromEntries(courses.map((c) => [c.id, c.title])), [courses]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await announcementService.remove(toDelete.id);
      setItems((list) => list.filter((a) => a.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const canDelete = (a) => isAdmin || a.author_id === user?.id;

  return (
    <PageContainer
      title="Announcements"
      subtitle={canPost ? 'Updates you have sent and received.' : 'Updates from your instructors and the platform.'}
      actions={
        canPost && (
          <Button onClick={() => setComposeOpen(true)}>
            <Icon name="plus" className="h-4 w-4" />
            New announcement
          </Button>
        )
      }
    >
      {error && items === null ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : items === null ? (
        <div className="space-y-3" role="status" aria-label="Loading announcements">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      ) : (
        <>
          <ErrorMessage message={error} />
          {items.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Icon name="megaphone" />}
                title="No announcements yet"
                description={
                  canPost
                    ? 'Announcements you send will appear here.'
                    : 'When your instructors post updates, they will appear here.'
                }
              />
            </Card>
          ) : (
            <ul className="space-y-3">
              {items.map((a) => (
                <li key={a.id}>
                  <Card as="article" aria-labelledby={`ann-${a.id}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 id={`ann-${a.id}`} className="font-semibold text-brown-soft">
                          {a.title}
                        </h2>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-brown-muted">
                          <Badge tone={a.audience === 'course' ? 'brand' : 'info'}>
                            {a.audience === 'course'
                              ? courseTitles[a.course_id] || 'Course'
                              : AUDIENCE_LABELS[a.audience] || a.audience}
                          </Badge>
                          <span>{formatDateTime(a.created_at)}</span>
                        </p>
                      </div>
                      {canDelete(a) && (
                        <Button variant="ghost" size="sm" onClick={() => setToDelete(a)}>
                          <Icon name="trash" className="h-4 w-4" />
                          Delete<span className="sr-only"> announcement {a.title}</span>
                        </Button>
                      )}
                    </div>
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-brown-soft">{a.body}</p>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {canPost && (
        <ComposeDialog
          isOpen={composeOpen}
          onClose={() => setComposeOpen(false)}
          isAdmin={isAdmin}
          courses={courses}
          onCreated={(created) => {
            setItems((list) => [created, ...(list || [])]);
            setComposeOpen(false);
          }}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        title="Delete announcement?"
        message={`"${toDelete?.title}" will be removed for everyone. Notifications already sent stay in people's inboxes.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
}
