import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { instructorService } from '../../services/instructorService';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Icon from '../../components/common/Icon';

const MAX_OPTIONS = 6;
const blankQuestion = () => ({ prompt: '', options: ['', ''], correct: 0 });

function toEditable(question) {
  const options = Array.isArray(question.options)
    ? question.options.map(String)
    : Object.values(question.options || {}).map(String);
  const correctByValue = options.findIndex(
    (o) => o.trim().toLowerCase() === String(question.correct_option).trim().toLowerCase()
  );
  const keys = Array.isArray(question.options) ? [] : Object.keys(question.options || {});
  const correctByKey = keys.indexOf(question.correct_option);
  return {
    prompt: question.prompt,
    options,
    correct: Math.max(0, correctByValue >= 0 ? correctByValue : correctByKey),
  };
}

function QuestionEditor({ value, onChange, onSave, onCancel, saving, error }) {
  const setOption = (i, text) => onChange({ ...value, options: value.options.map((o, idx) => (idx === i ? text : o)) });
  const removeOption = (i) => {
    const options = value.options.filter((_, idx) => idx !== i);
    const correct = value.correct === i ? 0 : value.correct > i ? value.correct - 1 : value.correct;
    onChange({ ...value, options, correct });
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="question-prompt" className="text-sm font-medium text-brown-soft">
          Question
        </label>
        <textarea
          id="question-prompt"
          value={value.prompt}
          onChange={(e) => onChange({ ...value, prompt: e.target.value })}
          rows={2}
          autoFocus
          className="mt-1.5 w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
        />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-brown-soft">Answers</legend>
        <p className="text-xs text-brown-muted">Select the correct one.</p>
        <div className="mt-2 space-y-2">
          {value.options.map((option, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="radio"
                name="correct-option"
                checked={value.correct === i}
                onChange={() => onChange({ ...value, correct: i })}
                aria-label={`Mark answer ${i + 1} as correct`}
                className="h-4 w-4 border-mocha-border text-emerald-600 focus:ring-emerald-600/30"
              />
              <input
                value={option}
                onChange={(e) => setOption(i, e.target.value)}
                placeholder={`Answer ${i + 1}`}
                aria-label={`Answer ${i + 1}`}
                className={`flex-1 rounded-lg border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 ${
                  value.correct === i ? 'border-emerald-400' : 'border-mocha-border'
                }`}
              />
              <button
                type="button"
                onClick={() => removeOption(i)}
                disabled={value.options.length <= 2}
                aria-label={`Remove answer ${i + 1}`}
                className="rounded p-1.5 text-brown-muted hover:text-red-700 disabled:opacity-30"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        {value.options.length < MAX_OPTIONS && (
          <button
            type="button"
            onClick={() => onChange({ ...value, options: [...value.options, ''] })}
            className="mt-2 text-sm font-medium text-burgundy hover:underline"
          >
            + Add answer
          </button>
        )}
      </fieldset>
      <ErrorMessage message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={onSave} loading={saving}>
          Save question
        </Button>
      </div>
    </div>
  );
}

export default function QuizBuilder() {
  const { id: courseId } = useParams();
  const [searchParams] = useSearchParams();
  const quizId = searchParams.get('quiz');

  const [quiz, setQuiz] = useState(null);
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({ title: '', passing_score: '70' });
  const [settingsNotice, setSettingsNotice] = useState('');
  const [editing, setEditing] = useState(null); // { id|null, value }
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    if (!quizId) return;
    setError('');
    try {
      const [q, c] = await Promise.all([instructorService.getQuiz(quizId), instructorService.getCourse(courseId)]);
      setQuiz(q);
      setCourse(c);
      setSettings({ title: q.title, passing_score: String(q.passing_score) });
    } catch (err) {
      setError(err.message);
    }
  }, [quizId, courseId]);

  useEffect(() => {
    load();
  }, [load]);

  const backTo = `/instructor/courses/${courseId}/curriculum`;

  if (!quizId) {
    return (
      <Card>
        <EmptyState
          title="No quiz selected"
          description="Open a quiz from the course curriculum."
          action={<Button to={backTo}>Go to curriculum</Button>}
        />
      </Card>
    );
  }
  if (!quiz && error) return <ErrorMessage message={error} onRetry={load} />;
  if (!quiz) return <Loader fullPage />;

  const editable = course && (course.status === 'draft' || course.status === 'changes_requested');
  const questions = quiz.questions || [];

  const saveSettings = async (e) => {
    e.preventDefault();
    setSettingsNotice('');
    setError('');
    try {
      await instructorService.updateQuiz(quizId, {
        title: settings.title.trim(),
        passing_score: Number(settings.passing_score),
      });
      setSettingsNotice('Saved.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const saveQuestion = async () => {
    const { value, id } = editing;
    const options = value.options.map((o) => o.trim());
    if (!value.prompt.trim()) return setEditError('Write the question.');
    if (options.some((o) => !o)) return setEditError('Fill in every answer or remove the empty ones.');
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length)
      return setEditError('Answers must be different from each other.');
    setSaving(true);
    setEditError('');
    const payload = { prompt: value.prompt.trim(), options, correct_option: options[value.correct] };
    try {
      if (id) await instructorService.updateQuestion(quizId, id, payload);
      else await instructorService.addQuestion(quizId, payload);
      setEditing(null);
      await load();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await instructorService.deleteQuestion(quizId, toDelete.id);
      setToDelete(null);
      load();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to={backTo} className="text-sm text-brown-muted hover:text-burgundy">
          ← Back to curriculum
        </Link>
        <h1 className="mt-1 text-2xl font-semibold text-brown-soft">{quiz.title}</h1>
        <p className="mt-1 text-sm text-brown-muted">
          {questions.length} question{questions.length === 1 ? '' : 's'} · pass mark {quiz.passing_score}%
        </p>
      </div>

      <ErrorMessage message={error} />
      {!editable && (
        <p className="rounded-lg bg-mocha-surface px-4 py-3 text-sm text-brown-muted">
          This course isn't editable right now, so the quiz is read-only.
        </p>
      )}

      {editable && (
        <Card>
          <form onSubmit={saveSettings} className="grid gap-4 sm:grid-cols-[1fr_9rem_auto] sm:items-end">
            <Input
              label="Quiz title"
              value={settings.title}
              onChange={(e) => setSettings((s) => ({ ...s, title: e.target.value }))}
            />
            <Input
              label="Pass mark (%)"
              type="number"
              min="0"
              max="100"
              value={settings.passing_score}
              onChange={(e) => setSettings((s) => ({ ...s, passing_score: e.target.value }))}
            />
            <Button type="submit" variant="secondary">
              Save
            </Button>
          </form>
          {settingsNotice && <p className="mt-2 text-sm text-emerald-700">{settingsNotice}</p>}
        </Card>
      )}

      <ol className="space-y-3">
        {questions.map((question, index) => (
          <li key={question.id}>
            <Card>
              {editing?.id === question.id ? (
                <QuestionEditor
                  value={editing.value}
                  onChange={(value) => setEditing((e) => ({ ...e, value }))}
                  onSave={saveQuestion}
                  onCancel={() => setEditing(null)}
                  saving={saving}
                  error={editError}
                />
              ) : (
                <div className="flex gap-3">
                  <span className="text-sm font-medium text-brown-muted">{index + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-brown-soft">{question.prompt}</p>
                    <ul className="mt-2 space-y-1">
                      {toEditable(question).options.map((option, i) => {
                        const correct = i === toEditable(question).correct;
                        return (
                          <li
                            key={i}
                            className={`flex items-center gap-2 text-sm ${correct ? 'font-medium text-emerald-800' : 'text-brown-muted'}`}
                          >
                            {correct ? <Icon name="check" className="h-4 w-4" /> : <span className="w-4" />}
                            {option}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  {editable && (
                    <div className="flex shrink-0 items-start">
                      <button
                        type="button"
                        onClick={() => {
                          setEditError('');
                          setEditing({ id: question.id, value: toEditable(question) });
                        }}
                        className="rounded p-1.5 text-brown-muted hover:bg-mocha-surface hover:text-brown-soft"
                        aria-label="Edit question"
                      >
                        <Icon name="edit" className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(question)}
                        className="rounded p-1.5 text-brown-muted hover:bg-mocha-surface hover:text-red-700"
                        aria-label="Delete question"
                      >
                        <Icon name="trash" className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>

      {editable &&
        (editing && !editing.id ? (
          <Card>
            <h2 className="mb-4 text-sm font-semibold text-brown-soft">New question</h2>
            <QuestionEditor
              value={editing.value}
              onChange={(value) => setEditing((e) => ({ ...e, value }))}
              onSave={saveQuestion}
              onCancel={() => setEditing(null)}
              saving={saving}
              error={editError}
            />
          </Card>
        ) : (
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => {
              setEditError('');
              setEditing({ id: null, value: blankQuestion() });
            }}
          >
            <Icon name="plus" className="h-4 w-4" /> Add question
          </Button>
        ))}

      {questions.length === 0 && !editing && (
        <p className="text-center text-sm text-brown-muted">
          Learners can't take this quiz until it has at least one question.
        </p>
      )}

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete this question?"
        message={toDelete?.prompt}
        confirmLabel="Delete"
      />
    </div>
  );
}
