import React, { useCallback, useEffect, useState } from 'react';
import { learnerService } from '../../services/learnerService';
import Button from '../common/Button';
import Badge from '../common/Badge';
import ErrorMessage from '../common/ErrorMessage';
import Input from '../common/Input';
import Loader from '../common/Loader';
import { formatRelativeTime } from '../../utils/formatDate';

function Thread({ questionId, onBack }) {
  const [question, setQuestion] = useState(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    learnerService
      .getQuestion(questionId)
      .then(setQuestion)
      .catch((err) => setError(err.message));
  }, [questionId]);

  useEffect(load, [load]);

  const send = async (e) => {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    try {
      await learnerService.answerQuestion(questionId, reply.trim());
      setReply('');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const upvote = async (answerId) => {
    try {
      const result = await learnerService.upvoteAnswer(answerId);
      setQuestion((q) => ({
        ...q,
        answers: q.answers.map((a) =>
          a.id === answerId ? { ...a, has_upvoted: result.upvoted, upvote_count: result.upvote_count } : a
        ),
      }));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="text-sm font-medium text-burgundy hover:underline">
        ← All questions
      </button>
      <ErrorMessage message={error} />
      {!question ? (
        <Loader />
      ) : (
        <>
          <div>
            <h3 className="text-base font-semibold text-brown-soft">{question.title}</h3>
            <p className="mt-1 text-xs text-brown-muted">
              {question.author_name || 'A learner'} · {formatRelativeTime(question.created_at)}
            </p>
            <p className="mt-3 whitespace-pre-wrap text-sm text-brown-soft">{question.body}</p>
          </div>
          <ul className="space-y-3 border-t border-mocha-border pt-4">
            {question.answers.length === 0 && <li className="text-sm text-brown-muted">No answers yet.</li>}
            {question.answers.map((answer) => (
              <li
                key={answer.id}
                className={`rounded-lg border p-3 ${answer.is_instructor_answer ? 'border-burgundy/30 bg-burgundy/[0.03]' : 'border-mocha-border bg-white'}`}
              >
                <div className="flex items-center gap-2 text-xs text-brown-muted">
                  <span className="font-medium text-brown-soft">{answer.author_name || 'Someone'}</span>
                  {answer.is_instructor_answer && <Badge tone="brand">Instructor</Badge>}
                  <span>{formatRelativeTime(answer.created_at)}</span>
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-sm text-brown-soft">{answer.body}</p>
                <button
                  type="button"
                  onClick={() => upvote(answer.id)}
                  className={`mt-2 text-xs ${answer.has_upvoted ? 'font-medium text-burgundy' : 'text-brown-muted hover:text-brown-soft'}`}
                >
                  Helpful ({answer.upvote_count})
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={send} className="space-y-2">
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              rows={3}
              placeholder="Write an answer"
              aria-label="Your answer"
              className="w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={sending} disabled={!reply.trim()}>
                Post answer
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}

/** Course questions and answers, filterable to the current lecture. */
export default function QAPanel({ courseId, lectureId }) {
  const [questions, setQuestions] = useState(null);
  const [scope, setScope] = useState('lecture');
  const [openId, setOpenId] = useState(null);
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ title: '', body: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const params = scope === 'lecture' && lectureId ? { lecture_id: lectureId } : {};
      setQuestions(await learnerService.getQuestions(courseId, params));
    } catch (err) {
      setError(err.message);
      setQuestions([]);
    }
  }, [courseId, lectureId, scope]);

  useEffect(() => {
    setOpenId(null);
    setQuestions(null);
    load();
  }, [load]);

  const ask = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    setSending(true);
    try {
      await learnerService.askQuestion(courseId, { ...form, lectureId: scope === 'lecture' ? lectureId : null });
      setForm({ title: '', body: '' });
      setAsking(false);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (openId)
    return (
      <Thread
        questionId={openId}
        onBack={() => {
          setOpenId(null);
          load();
        }}
      />
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-mocha-surface p-1 text-sm">
          {[
            ['lecture', 'This lecture'],
            ['course', 'Whole course'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setScope(value)}
              disabled={value === 'lecture' && !lectureId}
              className={`rounded-md px-3 py-1 disabled:opacity-40 ${scope === value ? 'bg-white font-medium text-brown-soft shadow-sm' : 'text-brown-muted'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {!asking && (
          <Button size="sm" variant="secondary" onClick={() => setAsking(true)}>
            Ask a question
          </Button>
        )}
      </div>

      {asking && (
        <form onSubmit={ask} className="space-y-3 rounded-lg border border-mocha-border bg-white p-4">
          <Input
            label="Question"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            maxLength={255}
          />
          <div>
            <label htmlFor="qa-body" className="text-sm font-medium text-brown-soft">
              Details
            </label>
            <textarea
              id="qa-body"
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              rows={4}
              className="mt-1.5 w-full rounded-lg border border-mocha-border px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={sending} disabled={!form.title.trim() || !form.body.trim()}>
              Post question
            </Button>
          </div>
        </form>
      )}

      <ErrorMessage message={error} />

      {questions === null ? (
        <Loader />
      ) : questions.length === 0 ? (
        <p className="text-sm text-brown-muted">No questions yet. Be the first to ask.</p>
      ) : (
        <ul className="divide-y divide-mocha-border rounded-lg border border-mocha-border bg-white">
          {questions.map((q) => (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => setOpenId(q.id)}
                className="block w-full px-4 py-3 text-left hover:bg-mocha-surface"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-brown-soft">{q.title}</p>
                  {q.is_resolved && <Badge tone="success">Resolved</Badge>}
                </div>
                <p className="mt-1 text-xs text-brown-muted">
                  {q.author_name || 'A learner'} · {formatRelativeTime(q.created_at)} · {q.answer_count}{' '}
                  {q.answer_count === 1 ? 'answer' : 'answers'}
                  {q.has_instructor_answer ? ' · instructor replied' : ''}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
