import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { codingService } from '../../services/codingService';
import { instructorService } from '../../services/instructorService';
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
import { DIFFICULTY_TONE, LANGUAGE_LABELS } from '../learner/CodingExercises';

const FIELD =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';
const MONO = `${FIELD} font-mono`;
const STATUS_TONE = { draft: 'neutral', published: 'success', archived: 'warning' };

function Field({ id, label, children, hint }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-brown-soft">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-brown-muted">{hint}</p>}
    </div>
  );
}

const EMPTY = {
  title: '',
  problem_statement: '',
  language: 'python',
  difficulty: 'easy',
  starter_code: '',
  solution_code: '',
  sample_input: '',
  sample_output: '',
  hints: '',
  explanation: '',
  max_score: '100',
  time_limit_ms: '2000',
};

function ExerciseDialog({ isOpen, onClose, onSaved, courseId, exercise }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm(
      exercise
        ? {
            ...EMPTY,
            ...Object.fromEntries(
              Object.keys(EMPTY).map((k) => [k, exercise[k] == null ? EMPTY[k] : String(exercise[k])])
            ),
            hints: (exercise.hints || []).join('\n'),
          }
        : EMPTY
    );
  }, [isOpen, exercise]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.problem_statement.trim()) return setError('Add a title and a problem statement.');
    setSaving(true);
    setError('');
    const body = {
      ...form,
      title: form.title.trim(),
      hints: form.hints
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean),
      max_score: parseInt(form.max_score, 10) || 100,
      time_limit_ms: parseInt(form.time_limit_ms, 10) || 2000,
    };
    try {
      const saved = exercise
        ? await codingService.updateExercise(exercise.id, body)
        : await codingService.createExercise(courseId, body);
      onSaved(saved);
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
      size="xl"
      title={exercise ? 'Edit exercise' : 'New coding exercise'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="exercise-form" loading={saving}>
            {exercise ? 'Save changes' : 'Create exercise'}
          </Button>
        </>
      }
    >
      <form id="exercise-form" onSubmit={submit} className="space-y-4">
        <ErrorMessage message={error} />
        <Input label="Title" value={form.title} onChange={set('title')} required maxLength={255} />
        <Field id="ex-statement" label="Problem statement">
          <textarea
            id="ex-statement"
            rows={6}
            className={FIELD}
            value={form.problem_statement}
            onChange={set('problem_statement')}
            required
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field id="ex-language" label="Language">
            <select id="ex-language" className={FIELD} value={form.language} onChange={set('language')}>
              {Object.entries(LANGUAGE_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field id="ex-difficulty" label="Difficulty">
            <select id="ex-difficulty" className={FIELD} value={form.difficulty} onChange={set('difficulty')}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </Field>
          <Input label="Max score" type="number" min="1" value={form.max_score} onChange={set('max_score')} />
          <Input
            label="Time limit (ms)"
            type="number"
            min="100"
            value={form.time_limit_ms}
            onChange={set('time_limit_ms')}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field id="ex-starter" label="Starter code" hint="What learners see in the editor at first.">
            <textarea
              id="ex-starter"
              rows={7}
              className={MONO}
              spellCheck={false}
              value={form.starter_code}
              onChange={set('starter_code')}
            />
          </Field>
          <Field id="ex-solution" label="Solution (never shown to learners)">
            <textarea
              id="ex-solution"
              rows={7}
              className={MONO}
              spellCheck={false}
              value={form.solution_code}
              onChange={set('solution_code')}
            />
          </Field>
          <Field id="ex-sample-in" label="Sample input">
            <textarea
              id="ex-sample-in"
              rows={3}
              className={MONO}
              value={form.sample_input}
              onChange={set('sample_input')}
            />
          </Field>
          <Field id="ex-sample-out" label="Sample output">
            <textarea
              id="ex-sample-out"
              rows={3}
              className={MONO}
              value={form.sample_output}
              onChange={set('sample_output')}
            />
          </Field>
        </div>
        <Field id="ex-hints" label="Hints" hint="One hint per line. Learners reveal them one at a time.">
          <textarea id="ex-hints" rows={3} className={FIELD} value={form.hints} onChange={set('hints')} />
        </Field>
        <Field id="ex-explanation" label="Explanation" hint="Shown to a learner after they solve the exercise.">
          <textarea
            id="ex-explanation"
            rows={3}
            className={FIELD}
            value={form.explanation}
            onChange={set('explanation')}
          />
        </Field>
      </form>
    </Modal>
  );
}

function TestCasesDialog({ exercise, onClose, onCountChange }) {
  const [cases, setCases] = useState(null);
  const [form, setForm] = useState({ input: '', expected_output: '', is_hidden: true, weight: '1' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!exercise) return;
    setCases(null);
    setError('');
    codingService.listTestCases(exercise.id).then(setCases, (err) => {
      setError(err.message);
      setCases([]);
    });
  }, [exercise]);

  const add = async (e) => {
    e.preventDefault();
    if (!form.expected_output.trim()) return setError('Add the expected output.');
    setSaving(true);
    setError('');
    try {
      const created = await codingService.createTestCase(exercise.id, {
        input: form.input,
        expected_output: form.expected_output,
        is_hidden: form.is_hidden,
        weight: parseInt(form.weight, 10) || 1,
      });
      const next = [...cases, created];
      setCases(next);
      onCountChange(exercise.id, next.length);
      setForm({ input: '', expected_output: '', is_hidden: true, weight: '1' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    setError('');
    try {
      await codingService.deleteTestCase(exercise.id, c.id);
      const next = cases.filter((x) => x.id !== c.id);
      setCases(next);
      onCountChange(exercise.id, next.length);
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleHidden = async (c) => {
    setError('');
    try {
      const updated = await codingService.updateTestCase(exercise.id, c.id, { is_hidden: !c.is_hidden });
      setCases((list) => list.map((x) => (x.id === c.id ? updated : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal isOpen={Boolean(exercise)} onClose={onClose} size="xl" title={`Test cases: ${exercise?.title || ''}`}>
      <div className="space-y-4">
        <ErrorMessage message={error} />
        {cases === null ? (
          <Skeleton className="h-24" />
        ) : cases.length === 0 ? (
          <p className="text-sm text-brown-muted">
            No test cases yet. An exercise needs at least one before it can be published.
          </p>
        ) : (
          <ul className="space-y-2">
            {cases.map((c, i) => (
              <li key={c.id} className="rounded-lg border border-mocha-border p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium text-brown-soft">Case {i + 1}</span>
                  <Badge tone={c.is_hidden ? 'neutral' : 'info'}>{c.is_hidden ? 'Hidden' : 'Visible example'}</Badge>
                  <span className="text-xs text-brown-muted">weight {c.weight}</span>
                  <span className="ml-auto flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => toggleHidden(c)}>
                      {c.is_hidden ? 'Show to learners' : 'Hide'}
                      <span className="sr-only"> case {i + 1}</span>
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(c)}>
                      <Icon name="trash" className="h-4 w-4" />
                      <span className="sr-only">Delete case {i + 1}</span>
                    </Button>
                  </span>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-mocha-surface p-2 font-mono text-xs">
                    {c.input || '(no input)'}
                  </pre>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-mocha-surface p-2 font-mono text-xs">
                    {c.expected_output}
                  </pre>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={add} className="space-y-3 border-t border-mocha-border pt-4">
          <h3 className="font-semibold text-brown-soft">Add a test case</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Field id="tc-input" label="Input">
              <textarea
                id="tc-input"
                rows={3}
                className={MONO}
                value={form.input}
                onChange={(e) => setForm((f) => ({ ...f, input: e.target.value }))}
              />
            </Field>
            <Field id="tc-output" label="Expected output">
              <textarea
                id="tc-output"
                rows={3}
                className={MONO}
                value={form.expected_output}
                onChange={(e) => setForm((f) => ({ ...f, expected_output: e.target.value }))}
                required
              />
            </Field>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm text-brown-soft">
              <input
                type="checkbox"
                checked={form.is_hidden}
                onChange={(e) => setForm((f) => ({ ...f, is_hidden: e.target.checked }))}
                className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/40"
              />
              Hidden from learners
            </label>
            <div className="w-28">
              <Input
                label="Weight"
                type="number"
                min="1"
                value={form.weight}
                onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
              />
            </div>
            <Button type="submit" loading={saving}>
              Add test case
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}

export default function InstructorCodingExercises() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [courses, setCourses] = useState(null);
  const [exercises, setExercises] = useState(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [editing, setEditing] = useState(undefined); // undefined closed, null new, object edit
  const [casesFor, setCasesFor] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(null);

  const courseId = params.get('course') || courses?.[0]?.id || '';

  const loadCourses = useCallback(async () => {
    setError('');
    try {
      setCourses(await instructorService.getMyCourses(user.id));
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, [user?.id]);

  const loadExercises = useCallback(async () => {
    if (!courseId) return;
    setListError('');
    setExercises(null);
    try {
      setExercises(await codingService.listExercises(courseId));
    } catch (err) {
      setListError(err.message);
      setExercises([]);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    loadExercises();
  }, [loadExercises]);

  const upsert = (saved) => {
    setExercises((list) => {
      const summary = { ...saved, test_case_count: saved.test_cases?.length ?? saved.test_case_count };
      return list.some((e) => e.id === saved.id)
        ? list.map((e) => (e.id === saved.id ? { ...e, ...summary } : e))
        : [...list, summary];
    });
    setEditing(undefined);
  };

  const openEdit = async (ex) => {
    setError('');
    try {
      setEditing(await codingService.getExercise(ex.id));
    } catch (err) {
      setError(err.message);
    }
  };

  const setStatus = async (ex, status) => {
    setBusy(ex.id);
    setError('');
    try {
      upsert(await codingService.updateExercise(ex.id, { status }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    setBusy(toDelete.id);
    try {
      await codingService.deleteExercise(toDelete.id);
      await loadExercises(); // deleted, or archived if learners already submitted
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
      setToDelete(null);
    }
  };

  if (courses === null) {
    return (
      <PageContainer title="Coding exercises">
        <Skeleton className="h-64" />
      </PageContainer>
    );
  }

  return (
    <PageContainer
      title="Coding exercises"
      subtitle="Programming problems graded automatically against your test cases."
      actions={
        courseId && (
          <Button onClick={() => setEditing(null)}>
            <Icon name="plus" className="h-4 w-4" />
            New exercise
          </Button>
        )
      }
    >
      <ErrorMessage message={error} onRetry={courses.length ? undefined : loadCourses} />
      {courses.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="code" />}
            title="Create a course first"
            description="Coding exercises belong to a course."
            action={<Button to="/instructor/courses/new">New course</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="max-w-md">
            <label htmlFor="coding-course" className="mb-1 block text-sm font-medium text-brown-soft">
              Course
            </label>
            <select
              id="coding-course"
              className={FIELD}
              value={courseId}
              onChange={(e) => setParams({ course: e.target.value })}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <Card padded={false}>
            {exercises === null ? (
              <div className="space-y-2 p-4" role="status" aria-label="Loading exercises">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : listError ? (
              <div className="p-4">
                <ErrorMessage message={listError} onRetry={loadExercises} />
              </div>
            ) : exercises.length === 0 ? (
              <EmptyState
                icon={<Icon name="code" />}
                title="No exercises in this course"
                description="Add a problem, give it test cases, then publish it."
                action={<Button onClick={() => setEditing(null)}>New exercise</Button>}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-mocha-border text-left text-xs uppercase tracking-wide text-brown-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Exercise
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Tests
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-mocha-border">
                    {exercises.map((ex) => (
                      <tr key={ex.id}>
                        <th scope="row" className="min-w-[12rem] px-4 py-3 text-left font-medium text-brown-soft">
                          {ex.title}
                          <span className="mt-1 flex gap-1.5">
                            <Badge tone={DIFFICULTY_TONE[ex.difficulty] || 'neutral'}>{ex.difficulty}</Badge>
                            <Badge>{LANGUAGE_LABELS[ex.language] || ex.language}</Badge>
                          </span>
                        </th>
                        <td className="px-4 py-3">
                          <Badge tone={STATUS_TONE[ex.status] || 'neutral'}>{ex.status}</Badge>
                        </td>
                        <td className="px-4 py-3 tabular-nums text-brown-muted">{ex.test_case_count ?? 0}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEdit(ex)}>
                              Edit<span className="sr-only"> {ex.title}</span>
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setCasesFor(ex)}>
                              Test cases<span className="sr-only"> for {ex.title}</span>
                            </Button>
                            {ex.status === 'published' ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setStatus(ex, 'draft')}
                                loading={busy === ex.id}
                              >
                                Unpublish<span className="sr-only"> {ex.title}</span>
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setStatus(ex, 'published')}
                                loading={busy === ex.id}
                                disabled={!ex.test_case_count}
                                title={ex.test_case_count ? undefined : 'Add a test case first'}
                              >
                                Publish<span className="sr-only"> {ex.title}</span>
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => setToDelete(ex)}>
                              <Icon name="trash" className="h-4 w-4" />
                              <span className="sr-only">Delete {ex.title}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <ExerciseDialog
        isOpen={editing !== undefined}
        exercise={editing}
        courseId={courseId}
        onClose={() => setEditing(undefined)}
        onSaved={upsert}
      />
      <TestCasesDialog
        exercise={casesFor}
        onClose={() => setCasesFor(null)}
        onCountChange={(id, n) =>
          setExercises((list) => list.map((e) => (e.id === id ? { ...e, test_case_count: n } : e)))
        }
      />
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        title="Delete exercise?"
        message={`"${toDelete?.title}" will be deleted. If learners have already submitted code, it is archived instead so their history is kept.`}
        confirmLabel="Delete"
        loading={busy === toDelete?.id}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
}
