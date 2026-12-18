import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { personalizationService } from '../../services/personalizationService';
import { learnerService } from '../../services/learnerService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Modal from '../../components/common/Modal';
import Input from '../../components/common/Input';
import ProgressBar from '../../components/common/ProgressBar';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';
import { formatDate } from '../../utils/formatDate';

const FIELD =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

const GOAL_TYPES = [
  { value: 'weekly_minutes', label: 'Study minutes each week' },
  { value: 'complete_course', label: 'Finish a course' },
  { value: 'master_topic', label: 'Master a topic' },
  { value: 'custom', label: 'Something else' },
];

function SectionHeading({ id, title, action }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold text-brown-soft">
        {title}
      </h2>
      {action}
    </div>
  );
}

function PanelError({ what, onRetry }) {
  return (
    <p className="text-sm text-brown-muted">
      Couldn't load {what}.{' '}
      <button type="button" onClick={onRetry} className="font-medium text-burgundy underline-offset-2 hover:underline">
        Try again
      </button>
    </p>
  );
}

function GoalDialog({ isOpen, onClose, onCreated, courses, topics }) {
  const empty = {
    goal_type: 'weekly_minutes',
    title: '',
    target_value: '120',
    course_id: '',
    topic_id: '',
    target_date: '',
  };
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(empty);
      setError('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const type = form.goal_type;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const body = { goal_type: type, target_date: form.target_date || null };
    if (type === 'weekly_minutes') {
      const n = parseInt(form.target_value, 10);
      if (!(n > 0)) return setError('Enter how many minutes per week.');
      body.target_value = n;
    }
    if (type === 'complete_course') {
      if (!form.course_id) return setError('Choose a course.');
      body.course_id = form.course_id;
    }
    if (type === 'master_topic') {
      if (!form.topic_id) return setError('Choose a topic.');
      const n = parseInt(form.target_value, 10);
      body.topic_id = form.topic_id;
      body.target_value = n > 0 && n <= 100 ? n : 80;
    }
    if (form.title.trim()) body.title = form.title.trim();
    if (type === 'custom' && !body.title) return setError('Describe your goal.');
    setSaving(true);
    try {
      onCreated(await personalizationService.createGoal(body));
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
      title="New goal"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="goal-form" loading={saving}>
            Save goal
          </Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-4">
        <ErrorMessage message={error} />
        <div>
          <label htmlFor="goal-type" className="mb-1 block text-sm font-medium text-brown-soft">
            Goal
          </label>
          <select id="goal-type" className={FIELD} value={type} onChange={set('goal_type')}>
            {GOAL_TYPES.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </div>
        {type === 'weekly_minutes' && (
          <Input
            label="Minutes per week"
            type="number"
            min="1"
            value={form.target_value}
            onChange={set('target_value')}
          />
        )}
        {type === 'complete_course' && (
          <div>
            <label htmlFor="goal-course" className="mb-1 block text-sm font-medium text-brown-soft">
              Course
            </label>
            {courses.length ? (
              <select id="goal-course" className={FIELD} value={form.course_id} onChange={set('course_id')}>
                <option value="">Choose a course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-sm text-brown-muted">Enroll in a course first.</p>
            )}
          </div>
        )}
        {type === 'master_topic' && (
          <>
            <div>
              <label htmlFor="goal-topic" className="mb-1 block text-sm font-medium text-brown-soft">
                Topic
              </label>
              {topics.length ? (
                <select id="goal-topic" className={FIELD} value={form.topic_id} onChange={set('topic_id')}>
                  <option value="">Choose a topic</option>
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm text-brown-muted">No topics have been set up yet.</p>
              )}
            </div>
            <Input
              label="Target score (%)"
              type="number"
              min="1"
              max="100"
              value={form.target_value}
              onChange={set('target_value')}
            />
          </>
        )}
        <Input
          label={type === 'custom' ? 'Describe your goal' : 'Title (optional)'}
          value={form.title}
          onChange={set('title')}
          maxLength={255}
        />
        <Input label="Target date (optional)" type="date" value={form.target_date} onChange={set('target_date')} />
      </form>
    </Modal>
  );
}

export default function Personalization() {
  const [goals, setGoals] = useState(undefined);
  const [mastery, setMastery] = useState(undefined);
  const [paths, setPaths] = useState(undefined);
  const [courses, setCourses] = useState([]);
  const [topics, setTopics] = useState([]);
  const [error, setError] = useState('');
  const [goalOpen, setGoalOpen] = useState(false);
  const [busy, setBusy] = useState(null);

  // undefined = loading, null = failed, array = loaded
  const loadGoals = useCallback(() => personalizationService.listGoals().then(setGoals, () => setGoals(null)), []);
  const loadMastery = useCallback(
    () => personalizationService.getMastery().then(setMastery, () => setMastery(null)),
    []
  );
  const loadPaths = useCallback(() => personalizationService.listPaths().then(setPaths, () => setPaths(null)), []);

  useEffect(() => {
    loadGoals();
    loadMastery();
    loadPaths();
    learnerService.getMyCourses().then(setCourses, () => {});
    personalizationService.listTopics().then(setTopics, () => {});
  }, [loadGoals, loadMastery, loadPaths]);

  const updateGoal = async (goal, data) => {
    setBusy(goal.id);
    setError('');
    try {
      const updated = await personalizationService.updateGoal(goal.id, data);
      setGoals((list) => list.map((g) => (g.id === goal.id ? updated : g)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const deleteGoal = async (goal) => {
    setBusy(goal.id);
    setError('');
    try {
      await personalizationService.deleteGoal(goal.id);
      setGoals((list) => list.filter((g) => g.id !== goal.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const togglePath = async (path) => {
    setBusy(path.id);
    setError('');
    try {
      if (path.enrolled) {
        await personalizationService.leavePath(path.id);
        setPaths((list) => list.map((p) => (p.id === path.id ? { ...p, enrolled: false } : p)));
      } else {
        const updated = await personalizationService.joinPath(path.id);
        setPaths((list) => list.map((p) => (p.id === path.id ? updated : p)));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const activeGoals = (goals || []).filter((g) => g.status !== 'abandoned');

  return (
    <PageContainer title="My growth" subtitle="Set goals, see which topics need practice, and follow learning paths.">
      <ErrorMessage message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Goals */}
        <section aria-labelledby="goals-heading">
          <SectionHeading
            id="goals-heading"
            title="Goals"
            action={
              <Button size="sm" onClick={() => setGoalOpen(true)}>
                <Icon name="plus" className="h-4 w-4" />
                New goal
              </Button>
            }
          />
          <Card>
            {goals === undefined ? (
              <div className="space-y-3" role="status" aria-label="Loading goals">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : goals === null ? (
              <PanelError what="your goals" onRetry={loadGoals} />
            ) : activeGoals.length === 0 ? (
              <EmptyState
                icon={<Icon name="target" />}
                title="No goals yet"
                description="A weekly study target or a course to finish helps you keep going."
              />
            ) : (
              <ul className="divide-y divide-mocha-border">
                {activeGoals.map((g) => (
                  <li key={g.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-brown-soft">{g.title}</p>
                        <p className="text-xs text-brown-muted">
                          {g.status === 'completed' ? 'Completed' : `${g.progress_percent}% done`}
                          {g.target_date && ` · due ${formatDate(g.target_date)}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        {g.status === 'active' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => updateGoal(g, { status: 'abandoned' })}
                            disabled={busy === g.id}
                          >
                            Drop<span className="sr-only"> goal {g.title}</span>
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => deleteGoal(g)} disabled={busy === g.id}>
                          <Icon name="trash" className="h-4 w-4" />
                          <span className="sr-only">Delete goal {g.title}</span>
                        </Button>
                      </div>
                    </div>
                    <ProgressBar
                      value={g.progress_percent}
                      className="mt-2"
                      tone={g.status === 'completed' ? 'success' : 'brand'}
                      label={`${g.title} progress`}
                    />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {/* Mastery */}
        <section aria-labelledby="mastery-heading">
          <SectionHeading id="mastery-heading" title="Topic mastery" />
          <Card>
            {mastery === undefined ? (
              <div className="space-y-3" role="status" aria-label="Loading topic mastery">
                <Skeleton className="h-8" />
                <Skeleton className="h-8" />
                <Skeleton className="h-8" />
              </div>
            ) : mastery === null ? (
              <PanelError what="topic mastery" onRetry={loadMastery} />
            ) : mastery.length === 0 ? (
              <EmptyState
                icon={<Icon name="chart" />}
                title="Nothing measured yet"
                description="Quizzes and coding exercises tagged with topics build your mastery scores."
              />
            ) : (
              <ul className="space-y-3">
                {mastery.map((m) => (
                  <li key={m.topic_id}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-medium text-brown-soft">
                        {m.topic_name}
                        {m.is_weak && <Badge tone="warning">Needs practice</Badge>}
                      </span>
                      <span className="tabular-nums text-brown-muted">
                        {Math.round(m.mastery_score)}%
                        <span className="sr-only">
                          , {m.correct} of {m.attempts} correct
                        </span>
                      </span>
                    </div>
                    <ProgressBar value={m.mastery_score} className="mt-1.5" label={`${m.topic_name} mastery`} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>

      {/* Paths */}
      <section aria-labelledby="paths-heading">
        <SectionHeading id="paths-heading" title="Learning paths" />
        {paths === undefined ? (
          <div className="grid gap-4 md:grid-cols-2" role="status" aria-label="Loading learning paths">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        ) : paths === null ? (
          <Card>
            <PanelError what="learning paths" onRetry={loadPaths} />
          </Card>
        ) : paths.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Icon name="compass" />}
              title="No learning paths yet"
              description="Paths are ordered sets of courses. They'll appear here once the platform publishes some."
            />
          </Card>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {paths.map((p) => (
              <li key={p.id}>
                <Card className="flex h-full flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-brown-soft">{p.title}</h3>
                      <p className="text-xs text-brown-muted">
                        {p.course_count} {p.course_count === 1 ? 'course' : 'courses'}
                        {p.level && ` · ${p.level}`}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={p.enrolled ? 'secondary' : 'primary'}
                      onClick={() => togglePath(p)}
                      loading={busy === p.id}
                    >
                      {p.enrolled ? 'Leave' : 'Follow'}
                      <span className="sr-only"> path {p.title}</span>
                    </Button>
                  </div>
                  {p.description && <p className="text-sm text-brown-muted line-clamp-3">{p.description}</p>}
                  {p.enrolled && <ProgressBar value={p.progress_percent} label={`${p.title} progress`} />}
                  {p.courses?.length > 0 && (
                    <ol className="space-y-1 text-sm">
                      {p.courses.map((c, i) => (
                        <li key={c.course_id} className="flex items-center gap-2">
                          <span className="w-5 shrink-0 text-right tabular-nums text-brown-muted">{i + 1}.</span>
                          <Link
                            to={c.enrolled ? `/learner/player/${c.course_id}` : `/learner/courses/${c.course_id}`}
                            className="min-w-0 flex-1 truncate text-brown-soft hover:text-burgundy focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 rounded"
                          >
                            {c.title}
                          </Link>
                          {c.completed ? (
                            <Badge tone="success">Done</Badge>
                          ) : c.enrolled ? (
                            <span className="tabular-nums text-xs text-brown-muted">{c.progress_percent}%</span>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <GoalDialog
        isOpen={goalOpen}
        onClose={() => setGoalOpen(false)}
        courses={courses}
        topics={topics}
        onCreated={(goal) => {
          setGoals((list) => [goal, ...(list || [])]);
          setGoalOpen(false);
        }}
      />
    </PageContainer>
  );
}
