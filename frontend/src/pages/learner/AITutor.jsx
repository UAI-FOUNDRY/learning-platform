import React, { useCallback, useEffect, useRef, useState } from 'react';
import { aiService } from '../../services/aiService';
import { learnerService } from '../../services/learnerService';
import PageContainer from '../../components/layout/PageContainer';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Skeleton from '../../components/common/Skeleton';
import Icon from '../../components/common/Icon';
import Loader from '../../components/common/Loader';
import { formatRelativeTime } from '../../utils/formatDate';

const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';
const FIELD =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

function Message({ message }) {
  const mine = message.role === 'user';
  return (
    <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
          mine ? 'bg-burgundy text-white' : 'border border-mocha-border bg-white text-brown-soft'
        }`}
      >
        <span className="sr-only">{mine ? 'You said: ' : 'Tutor said: '}</span>
        {message.content}
      </div>
    </li>
  );
}

export default function AITutor() {
  const [status, setStatus] = useState(null);
  const [conversations, setConversations] = useState(null);
  const [courses, setCourses] = useState([]);
  const [active, setActive] = useState(null); // ConversationDetail
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [draft, setDraft] = useState('');
  const [courseId, setCourseId] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const listEndRef = useRef(null);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [st, convs, myCourses] = await Promise.all([
        aiService.getStatus(),
        aiService.listConversations({ assistant_type: 'learning' }),
        learnerService.getMyCourses().catch(() => []),
      ]);
      setStatus(st);
      setConversations(convs);
      setCourses(myCourses);
    } catch (err) {
      setLoadError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ block: 'end' });
  }, [active?.messages?.length]);

  const openConversation = async (id) => {
    setError('');
    setLoadingConversation(true);
    try {
      setActive(await aiService.getConversation(id));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingConversation(false);
    }
  };

  const startNew = () => {
    setActive(null);
    setDraft('');
    setError('');
  };

  const removeConversation = async (id) => {
    setError('');
    try {
      await aiService.deleteConversation(id);
      setConversations((list) => list.filter((c) => c.id !== id));
      if (active?.id === id) setActive(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    setError('');
    try {
      let conversation = active;
      if (!conversation) {
        const created = await aiService.createConversation({
          assistant_type: 'learning',
          context_type: courseId ? 'course' : 'none',
          context_id: courseId || null,
          title: content.slice(0, 60),
        });
        conversation = { ...created, messages: [] };
        setConversations((list) => [created, ...(list || [])]);
      }
      const pending = { id: `pending-${Date.now()}`, role: 'user', content };
      setActive({ ...conversation, messages: [...(conversation.messages || []), pending] });
      setDraft('');
      const exchange = await aiService.sendMessage(conversation.id, content);
      setActive({
        ...conversation,
        messages: [...(conversation.messages || []), exchange.user_message, exchange.assistant_message],
      });
      setStatus((s) => (s ? { ...s, used_today: s.daily_limit - exchange.messages_left_today } : s));
    } catch (err) {
      setError(err.message);
      setDraft(content);
      // Drop the optimistic message; reload the conversation if it exists on the server.
      setActive((a) =>
        a ? { ...a, messages: (a.messages || []).filter((m) => !String(m.id).startsWith('pending-')) } : a
      );
    } finally {
      setSending(false);
    }
  };

  if (loadError && !status) {
    return (
      <PageContainer title="AI tutor">
        <ErrorMessage message={loadError} onRetry={load} />
      </PageContainer>
    );
  }

  if (!status || conversations === null) {
    return (
      <PageContainer title="AI tutor">
        <div className="grid gap-4 lg:grid-cols-[18rem_1fr]" role="status" aria-label="Loading AI tutor">
          <Skeleton className="h-64" />
          <Skeleton className="h-96" />
        </div>
      </PageContainer>
    );
  }

  if (!status.enabled) {
    return (
      <PageContainer title="AI tutor" subtitle="Ask questions about your courses and get explanations.">
        <Card>
          <EmptyState
            icon={<Icon name="sparkles" />}
            title="The AI tutor isn't available right now"
            description={status.reason || 'The platform administrator hasn’t turned the AI tutor on yet.'}
          />
        </Card>
      </PageContainer>
    );
  }

  const left = Math.max(0, status.daily_limit - status.used_today);
  const outOfMessages = left <= 0;

  return (
    <PageContainer
      title="AI tutor"
      subtitle="Ask questions about your courses and get step-by-step explanations."
      actions={
        <p className="text-sm text-brown-muted tabular-nums" aria-live="polite">
          {left} of {status.daily_limit} messages left today
        </p>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
        <Card padded={false} className="flex flex-col overflow-hidden">
          <div className="border-b border-mocha-border p-3">
            <Button className="w-full" onClick={startNew}>
              <Icon name="plus" className="h-4 w-4" />
              New conversation
            </Button>
          </div>
          {conversations.length === 0 ? (
            <p className="p-4 text-sm text-brown-muted">Your conversations will appear here.</p>
          ) : (
            <ul className="max-h-[28rem] overflow-y-auto p-2" aria-label="Conversations">
              {conversations.map((c) => (
                <li key={c.id} className="group flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openConversation(c.id)}
                    aria-current={active?.id === c.id ? 'true' : undefined}
                    className={`min-w-0 flex-1 rounded-lg px-3 py-2 text-left ${FOCUS_RING} ${
                      active?.id === c.id ? 'bg-burgundy/10 text-burgundy' : 'text-brown-soft hover:bg-mocha-surface'
                    }`}
                  >
                    <span className="block truncate text-sm font-medium">{c.title || 'Untitled conversation'}</span>
                    <span className="block text-xs text-brown-muted">
                      {formatRelativeTime(c.updated_at || c.created_at)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeConversation(c.id)}
                    className={`rounded-md p-2 text-brown-muted hover:bg-mocha-surface hover:text-red-700 ${FOCUS_RING}`}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                    <span className="sr-only">Delete conversation {c.title || ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padded={false} className="flex min-h-[28rem] flex-col">
          <div className="flex-1 overflow-y-auto p-4">
            {loadingConversation ? (
              <Loader label="Loading conversation" />
            ) : active?.messages?.length ? (
              <ul className="space-y-3" aria-live="polite">
                {active.messages.map((m) => (
                  <Message key={m.id} message={m} />
                ))}
                {sending && (
                  <li className="text-sm text-brown-muted" role="status">
                    The tutor is thinking…
                  </li>
                )}
                <li ref={listEndRef} aria-hidden="true" />
              </ul>
            ) : (
              <EmptyState
                icon={<Icon name="sparkles" />}
                title="Ask the tutor anything"
                description="For example: explain a concept from a lecture, or walk through a quiz question you got wrong."
              />
            )}
          </div>

          <form onSubmit={send} className="space-y-2 border-t border-mocha-border p-3">
            <ErrorMessage message={error} />
            {!active && courses.length > 0 && (
              <div>
                <label htmlFor="tutor-course" className="mb-1 block text-xs font-medium text-brown-muted">
                  About a course (optional)
                </label>
                <select
                  id="tutor-course"
                  className={FIELD}
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                >
                  <option value="">General question</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="tutor-input" className="sr-only">
                Your question
              </label>
              <textarea
                id="tutor-input"
                rows={2}
                className={`${FIELD} resize-none`}
                placeholder={outOfMessages ? 'You have used all of today’s messages.' : 'Type your question…'}
                value={draft}
                disabled={outOfMessages}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) send(e);
                }}
              />
              <Button type="submit" loading={sending} disabled={outOfMessages || !draft.trim()}>
                Send
              </Button>
            </div>
            <p className="text-xs text-brown-muted">Enter to send, Shift + Enter for a new line.</p>
          </form>
        </Card>
      </div>
    </PageContainer>
  );
}
