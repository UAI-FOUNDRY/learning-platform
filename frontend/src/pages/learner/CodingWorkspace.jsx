import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { codingService } from '../../services/codingService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';
import { formatRelativeTime } from '../../utils/formatDate';
import { DIFFICULTY_TONE, LANGUAGE_LABELS } from './CodingExercises';

const PENDING = new Set(['queued', 'running']);
const POLL_MS = 1500;
const POLL_LIMIT = 80; // ~2 minutes

const STATUS_LABELS = {
  queued: 'Queued',
  running: 'Running',
  accepted: 'Accepted',
  wrong_answer: 'Wrong answer',
  compile_error: 'Compile error',
  runtime_error: 'Runtime error',
  time_limit_exceeded: 'Time limit exceeded',
  memory_limit_exceeded: 'Memory limit exceeded',
  internal_error: 'Runner error',
};

const statusTone = (s) => (s === 'accepted' ? 'success' : PENDING.has(s) ? 'info' : 'danger');

const MONO =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 font-mono text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

function Pre({ label, children }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-brown-muted">{label}</p>
      <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-mocha-surface p-3 font-mono text-xs text-brown-soft">
        {children === '' || children == null ? '(empty)' : children}
      </pre>
    </div>
  );
}

function ResultPanel({ result }) {
  if (!result) return null;
  const pending = PENDING.has(result.status);
  return (
    <Card aria-live="polite" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-brown-soft">{result.kind === 'run' ? 'Run result' : 'Submission result'}</h2>
        <Badge tone={statusTone(result.status)}>{STATUS_LABELS[result.status] || result.status}</Badge>
        {result.kind !== 'run' && result.score != null && (
          <span className="text-sm tabular-nums text-brown-muted">
            Score {result.score} · {result.passed_count}/{result.total_count} tests passed
          </span>
        )}
        {result.execution_time_ms != null && (
          <span className="text-xs tabular-nums text-brown-muted">{result.execution_time_ms} ms</span>
        )}
      </div>
      {pending ? (
        <p className="text-sm text-brown-muted" role="status">
          Waiting for the code runner…
        </p>
      ) : (
        <>
          {result.kind === 'run' && <Pre label="Output">{result.stdout}</Pre>}
          {result.stderr && <Pre label="Errors">{result.stderr}</Pre>}
          {result.results?.length > 0 && (
            <ul className="space-y-2">
              {result.results.map((r) => (
                <li key={r.test_case_id} className="rounded-lg border border-mocha-border p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium text-brown-soft">Test {r.number}</span>
                    {r.is_hidden && <Badge>Hidden</Badge>}
                    <Badge tone={statusTone(r.status)}>{STATUS_LABELS[r.status] || r.status}</Badge>
                  </div>
                  {!r.is_hidden && (r.input != null || r.actual_output != null) && (
                    <div className="mt-2 grid gap-2 md:grid-cols-3">
                      <Pre label="Input">{r.input}</Pre>
                      <Pre label="Expected">{r.expected_output}</Pre>
                      <Pre label="Your output">{r.actual_output}</Pre>
                    </div>
                  )}
                  {r.error_message && <p className="mt-2 text-xs text-red-800">{r.error_message}</p>}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

export default function CodingWorkspace() {
  const { exerciseId } = useParams();
  const [exercise, setExercise] = useState(null);
  const [runner, setRunner] = useState(null);
  const [code, setCode] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [savedAt, setSavedAt] = useState(null);
  const [hints, setHints] = useState([]);
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(''); // 'save' | 'run' | 'submit' | 'hint'
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const pollRef = useRef(null);
  const dirtyRef = useRef(false);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [ex, draft, runnerStatus, subs] = await Promise.all([
        codingService.getExercise(exerciseId),
        codingService.getDraft(exerciseId).catch(() => null),
        codingService.getRunner().catch(() => null),
        codingService.listSubmissions(exerciseId).catch(() => []),
      ]);
      setExercise(ex);
      setCode(draft?.source_code ?? ex.starter_code ?? '');
      setSavedAt(draft?.updated_at || null);
      setRunner(runnerStatus);
      setHistory(subs.filter((s) => s.kind !== 'run'));
    } catch (err) {
      setLoadError(err.message);
    }
  }, [exerciseId]);

  useEffect(() => {
    load();
    return () => clearTimeout(pollRef.current);
  }, [load]);

  const save = useCallback(
    async (quiet = false) => {
      if (!quiet) setBusy('save');
      try {
        const draft = await codingService.saveDraft(exerciseId, code, exercise?.language);
        setSavedAt(draft.updated_at || new Date().toISOString());
        dirtyRef.current = false;
      } catch (err) {
        if (!quiet) setError(err.message);
      } finally {
        if (!quiet) setBusy('');
      }
    },
    [exerciseId, code, exercise?.language]
  );

  // Autosave a few seconds after typing stops.
  useEffect(() => {
    if (!dirtyRef.current) return undefined;
    const t = setTimeout(() => save(true), 4000);
    return () => clearTimeout(t);
  }, [code, save]);

  const poll = (id, attempt = 0) => {
    pollRef.current = setTimeout(async () => {
      try {
        const detail = await codingService.getSubmission(id);
        setResult(detail);
        if (PENDING.has(detail.status) && attempt < POLL_LIMIT) {
          poll(id, attempt + 1);
          return;
        }
        if (PENDING.has(detail.status)) setError('The code runner is taking too long. Check back in a moment.');
        setBusy('');
        if (detail.kind !== 'run') {
          setHistory((h) => [detail, ...h.filter((s) => s.id !== detail.id)]);
          if (detail.status === 'accepted' && !exercise?.solved) {
            codingService.getExercise(exerciseId).then(setExercise, () => {});
          }
        }
      } catch (err) {
        setError(err.message);
        setBusy('');
      }
    }, POLL_MS);
  };

  const execute = async (kind) => {
    clearTimeout(pollRef.current);
    setError('');
    setBusy(kind);
    try {
      const started =
        kind === 'run'
          ? await codingService.run(exerciseId, code, customInput, exercise.language)
          : await codingService.submit(exerciseId, code, exercise.language);
      setResult(started);
      if (PENDING.has(started.status)) poll(started.id);
      else {
        setResult(await codingService.getSubmission(started.id));
        setBusy('');
      }
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  };

  const showHint = async () => {
    setBusy('hint');
    setError('');
    try {
      const hint = await codingService.getHint(exerciseId, hints.length + 1);
      setHints((h) => [...h, hint.hint]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  if (loadError) {
    return (
      <PageContainer title="Coding exercise">
        <ErrorMessage message={loadError} onRetry={load} />
      </PageContainer>
    );
  }

  if (!exercise) {
    return (
      <PageContainer title="Coding exercise">
        <div className="grid gap-4 lg:grid-cols-2" role="status" aria-label="Loading exercise">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </PageContainer>
    );
  }

  const canExecute = runner?.available !== false;
  const working = busy === 'run' || busy === 'submit';

  return (
    <PageContainer
      title={exercise.title}
      subtitle={
        <span className="flex flex-wrap items-center gap-2">
          <Badge tone={DIFFICULTY_TONE[exercise.difficulty] || 'neutral'}>{exercise.difficulty}</Badge>
          <Badge>{LANGUAGE_LABELS[exercise.language] || exercise.language}</Badge>
          {exercise.solved && <Badge tone="success">Solved</Badge>}
          <span className="text-xs tabular-nums text-brown-muted">
            Best score {exercise.best_score ?? '–'} / {exercise.max_score}
          </span>
        </span>
      }
      actions={
        <Button variant="secondary" to="/learner/coding">
          All exercises
        </Button>
      }
    >
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <section aria-labelledby="problem-heading" className="space-y-3">
            <h2 id="problem-heading" className="font-semibold text-brown-soft">
              Problem
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-brown-soft">{exercise.problem_statement}</p>
            {(exercise.sample_input || exercise.sample_output) && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Pre label="Sample input">{exercise.sample_input}</Pre>
                <Pre label="Sample output">{exercise.sample_output}</Pre>
              </div>
            )}
            {exercise.sample_test_cases?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-brown-muted">Examples</p>
                {exercise.sample_test_cases.map((c, i) => (
                  <div key={c.id} className="grid gap-2 sm:grid-cols-2">
                    <Pre label={`Input ${i + 1}`}>{c.input}</Pre>
                    <Pre label={`Expected ${i + 1}`}>{c.expected_output}</Pre>
                  </div>
                ))}
              </div>
            )}
            <p className="text-xs text-brown-muted tabular-nums">
              Time limit {exercise.time_limit_ms} ms · memory {exercise.memory_limit_mb} MB
            </p>
          </section>

          {exercise.hints_count > 0 && (
            <section aria-labelledby="hints-heading" className="space-y-2 border-t border-mocha-border pt-4">
              <h2 id="hints-heading" className="font-semibold text-brown-soft">
                Hints
              </h2>
              {hints.length > 0 && (
                <ol className="list-decimal space-y-1 pl-5 text-sm text-brown-soft">
                  {hints.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ol>
              )}
              {hints.length < exercise.hints_count && (
                <Button size="sm" variant="outline" onClick={showHint} loading={busy === 'hint'}>
                  Show hint {hints.length + 1} of {exercise.hints_count}
                </Button>
              )}
            </section>
          )}

          {exercise.explanation && (
            <section aria-labelledby="explanation-heading" className="space-y-2 border-t border-mocha-border pt-4">
              <h2 id="explanation-heading" className="font-semibold text-brown-soft">
                Explanation
              </h2>
              <p className="whitespace-pre-line text-sm text-brown-soft">{exercise.explanation}</p>
            </section>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="code-editor" className="font-semibold text-brown-soft">
                Your code
              </label>
              <span className="text-xs text-brown-muted" aria-live="polite">
                {savedAt ? `Saved ${formatRelativeTime(savedAt)}` : 'Not saved yet'}
              </span>
            </div>
            <textarea
              id="code-editor"
              rows={18}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className={`${MONO} resize-y leading-relaxed`}
              value={code}
              onChange={(e) => {
                dirtyRef.current = true;
                setCode(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Tab' && !e.shiftKey) {
                  e.preventDefault();
                  const { selectionStart: s, selectionEnd: end } = e.target;
                  const next = `${code.slice(0, s)}    ${code.slice(end)}`;
                  dirtyRef.current = true;
                  setCode(next);
                  requestAnimationFrame(() => e.target.setSelectionRange(s + 4, s + 4));
                }
              }}
            />
            <p className="text-xs text-brown-muted">Tab inserts spaces. Press Esc, then Tab, to leave the editor.</p>
            <details>
              <summary className="cursor-pointer text-sm font-medium text-brown-soft">Custom input for Run</summary>
              <label htmlFor="custom-input" className="sr-only">
                Custom input
              </label>
              <textarea
                id="custom-input"
                rows={3}
                className={`${MONO} mt-2`}
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
              />
            </details>
            <ErrorMessage message={error} />
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => save(false)} loading={busy === 'save'} disabled={working}>
                Save code
              </Button>
              <Button
                variant="outline"
                onClick={() => execute('run')}
                loading={busy === 'run'}
                disabled={!canExecute || working}
              >
                <Icon name="play" className="h-4 w-4" />
                Run
              </Button>
              <Button onClick={() => execute('submit')} loading={busy === 'submit'} disabled={!canExecute || working}>
                Submit
              </Button>
            </div>
            {!canExecute && (
              <p className="text-xs text-brown-muted">
                Run and Submit are off because no code runner is connected to this platform.
              </p>
            )}
          </Card>

          <ResultPanel result={result} />

          {history.length > 0 && (
            <Card>
              <h2 className="mb-2 font-semibold text-brown-soft">Your submissions</h2>
              <ul className="divide-y divide-mocha-border text-sm">
                {history.slice(0, 10).map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Badge tone={statusTone(s.status)}>{STATUS_LABELS[s.status] || s.status}</Badge>
                    <span className="tabular-nums text-brown-muted">
                      {s.score != null ? `${s.score}/${exercise.max_score}` : ''}
                    </span>
                    <span className="ml-auto text-xs text-brown-muted">{formatRelativeTime(s.created_at)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
