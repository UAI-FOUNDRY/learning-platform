import React, { useCallback, useEffect, useState } from 'react';
import { personalizationService } from '../../services/personalizationService';
import { courseService } from '../../services/courseService';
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

const FIELD =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';
const STATUS_TONE = { draft: 'neutral', published: 'success', archived: 'warning' };

function PathDialog({ isOpen, onClose, onSaved, path, courses }) {
  const [form, setForm] = useState({ title: '', description: '', level: '', course_ids: [] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm({
      title: path?.title || '',
      description: path?.description || '',
      level: path?.level || '',
      course_ids: (path?.courses || []).map((c) => c.course_id),
    });
  }, [isOpen, path]);

  const move = (i, dir) =>
    setForm((f) => {
      const ids = [...f.course_ids];
      const j = i + dir;
      if (j < 0 || j >= ids.length) return f;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      return { ...f, course_ids: ids };
    });

  const titleOf = (id) =>
    courses.find((c) => c.id === id)?.title || path?.courses?.find((c) => c.course_id === id)?.title || id;
  const available = courses.filter((c) => !form.course_ids.includes(c.id));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Enter a title.');
    setSaving(true);
    setError('');
    const body = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      level: form.level || null,
      course_ids: form.course_ids,
    };
    try {
      onSaved(
        path ? await personalizationService.updatePath(path.id, body) : await personalizationService.createPath(body)
      );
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
      size="lg"
      title={path ? 'Edit learning path' : 'New learning path'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="path-form" loading={saving}>
            {path ? 'Save changes' : 'Create path'}
          </Button>
        </>
      }
    >
      <form id="path-form" onSubmit={submit} className="space-y-4">
        <ErrorMessage message={error} />
        <Input
          label="Title"
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          required
        />
        <div>
          <label htmlFor="path-description" className="mb-1 block text-sm font-medium text-brown-soft">
            Description
          </label>
          <textarea
            id="path-description"
            rows={3}
            className={FIELD}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />
        </div>
        <div>
          <label htmlFor="path-level" className="mb-1 block text-sm font-medium text-brown-soft">
            Level
          </label>
          <select
            id="path-level"
            className={FIELD}
            value={form.level}
            onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}
          >
            <option value="">Any level</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-brown-soft">Courses, in order</legend>
          {form.course_ids.length === 0 ? (
            <p className="text-sm text-brown-muted">No courses added yet.</p>
          ) : (
            <ol className="space-y-1">
              {form.course_ids.map((id, i) => (
                <li
                  key={id}
                  className="flex items-center gap-2 rounded-lg border border-mocha-border px-3 py-1.5 text-sm"
                >
                  <span className="w-5 tabular-nums text-brown-muted">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate text-brown-soft">{titleOf(id)}</span>
                  <Button size="sm" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
                    <Icon name="arrowUp" className="h-4 w-4" />
                    <span className="sr-only">Move {titleOf(id)} up</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => move(i, 1)}
                    disabled={i === form.course_ids.length - 1}
                  >
                    <Icon name="arrowDown" className="h-4 w-4" />
                    <span className="sr-only">Move {titleOf(id)} down</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setForm((f) => ({ ...f, course_ids: f.course_ids.filter((x) => x !== id) }))}
                  >
                    <Icon name="close" className="h-4 w-4" />
                    <span className="sr-only">Remove {titleOf(id)}</span>
                  </Button>
                </li>
              ))}
            </ol>
          )}
          {available.length > 0 && (
            <>
              <label htmlFor="path-add-course" className="sr-only">
                Add a course
              </label>
              <select
                id="path-add-course"
                className={FIELD}
                value=""
                onChange={(e) =>
                  e.target.value && setForm((f) => ({ ...f, course_ids: [...f.course_ids, e.target.value] }))
                }
              >
                <option value="">Add a published course…</option>
                {available.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}

export default function LearningPaths() {
  const [paths, setPaths] = useState(undefined);
  const [topics, setTopics] = useState(undefined);
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(undefined);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(null);
  const [topicName, setTopicName] = useState('');
  const [addingTopic, setAddingTopic] = useState(false);

  const loadPaths = useCallback(
    () => personalizationService.listPaths({ all: true }).then(setPaths, () => setPaths(null)),
    []
  );
  const loadTopics = useCallback(() => personalizationService.listTopics().then(setTopics, () => setTopics(null)), []);

  useEffect(() => {
    loadPaths();
    loadTopics();
    courseService.listCatalog({ limit: 100 }).then(
      (r) => setCourses(r.courses),
      () => {}
    );
  }, [loadPaths, loadTopics]);

  const saved = (p) => {
    setPaths((list) => (list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...list]));
    setEditing(undefined);
  };

  const setStatus = async (p, status) => {
    setBusy(p.id);
    setError('');
    try {
      saved(await personalizationService.updatePath(p.id, { status }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    setBusy(toDelete.id);
    try {
      if (toDelete.kind === 'topic') {
        await personalizationService.deleteTopic(toDelete.id);
        setTopics((list) => list.filter((t) => t.id !== toDelete.id));
      } else {
        await personalizationService.deletePath(toDelete.id);
        setPaths((list) => list.filter((p) => p.id !== toDelete.id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
      setToDelete(null);
    }
  };

  const addTopic = async (e) => {
    e.preventDefault();
    if (!topicName.trim()) return;
    setAddingTopic(true);
    setError('');
    try {
      const t = await personalizationService.createTopic({ name: topicName.trim() });
      setTopics((list) => [...(list || []), t]);
      setTopicName('');
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingTopic(false);
    }
  };

  return (
    <PageContainer
      title="Learning paths & topics"
      subtitle="Paths are ordered sets of courses learners can follow. Topics measure what learners have mastered."
      actions={
        <Button onClick={() => setEditing(null)}>
          <Icon name="plus" className="h-4 w-4" />
          New path
        </Button>
      }
    >
      <ErrorMessage message={error} />

      <section aria-labelledby="paths-heading" className="space-y-3">
        <h2 id="paths-heading" className="text-lg font-semibold text-brown-soft">
          Learning paths
        </h2>
        <Card padded={false}>
          {paths === undefined ? (
            <div className="space-y-2 p-4" role="status" aria-label="Loading paths">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : paths === null ? (
            <div className="p-4">
              <ErrorMessage message="Couldn't load learning paths." onRetry={loadPaths} />
            </div>
          ) : paths.length === 0 ? (
            <EmptyState
              icon={<Icon name="compass" />}
              title="No learning paths yet"
              description="Create a path, add courses in order, then publish it so learners can follow it."
            />
          ) : (
            <ul className="divide-y divide-mocha-border">
              {paths.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-brown-soft">{p.title}</p>
                    <p className="text-xs text-brown-muted">
                      {p.course_count} {p.course_count === 1 ? 'course' : 'courses'}
                      {p.level && ` · ${p.level}`}
                    </p>
                  </div>
                  <Badge tone={STATUS_TONE[p.status] || 'neutral'}>{p.status}</Badge>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                      Edit<span className="sr-only"> {p.title}</span>
                    </Button>
                    {p.status === 'published' ? (
                      <Button size="sm" variant="ghost" onClick={() => setStatus(p, 'draft')} loading={busy === p.id}>
                        Unpublish<span className="sr-only"> {p.title}</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setStatus(p, 'published')}
                        loading={busy === p.id}
                        disabled={!p.course_count}
                      >
                        Publish<span className="sr-only"> {p.title}</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setToDelete({ ...p, kind: 'path', label: p.title })}
                    >
                      <Icon name="trash" className="h-4 w-4" />
                      <span className="sr-only">Delete {p.title}</span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section aria-labelledby="topics-heading" className="space-y-3">
        <h2 id="topics-heading" className="text-lg font-semibold text-brown-soft">
          Topics
        </h2>
        <Card className="space-y-4">
          {topics === undefined ? (
            <Skeleton className="h-10" />
          ) : topics === null ? (
            <ErrorMessage message="Couldn't load topics." onRetry={loadTopics} />
          ) : topics.length === 0 ? (
            <p className="text-sm text-brown-muted">No topics yet. Add skills such as "Loops" or "SQL joins".</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {topics.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-1 rounded-full border border-mocha-border bg-mocha-surface py-1 pl-3 pr-1 text-sm text-brown-soft"
                >
                  {t.name}
                  <button
                    type="button"
                    onClick={() => setToDelete({ ...t, kind: 'topic', label: t.name })}
                    className="rounded-full p-1 text-brown-muted hover:bg-white hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40"
                  >
                    <Icon name="close" className="h-3.5 w-3.5" />
                    <span className="sr-only">Delete topic {t.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addTopic} className="flex max-w-md items-end gap-2">
            <div className="flex-1">
              <Input
                label="New topic"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                maxLength={100}
              />
            </div>
            <Button type="submit" loading={addingTopic} disabled={!topicName.trim()}>
              Add
            </Button>
          </form>
        </Card>
      </section>

      <PathDialog
        isOpen={editing !== undefined}
        path={editing}
        courses={courses}
        onClose={() => setEditing(undefined)}
        onSaved={saved}
      />
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        title={toDelete?.kind === 'topic' ? 'Delete topic?' : 'Delete learning path?'}
        message={
          toDelete?.kind === 'topic'
            ? `"${toDelete?.label}" will be removed from every course, question and exercise tagged with it.`
            : `"${toDelete?.label}" will be deleted. The courses in it are not affected.`
        }
        confirmLabel="Delete"
        loading={busy === toDelete?.id}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
}
