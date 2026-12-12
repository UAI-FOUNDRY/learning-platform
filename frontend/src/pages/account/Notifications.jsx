import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationService } from '../../services/notificationService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { formatRelativeTime, formatDateTime } from '../../utils/formatDate';

const TYPE_LABELS = {
  welcome: 'Welcome',
  course_enrollment: 'New enrollment',
  course_approved: 'Course approved',
  course_rejected: 'Course rejected',
  changes_requested: 'Changes requested',
  assignment_deadline: 'Assignment deadline',
  assignment_graded: 'Assignment graded',
  quiz_result: 'Quiz result',
  course_completed: 'Course completed',
  certificate_issued: 'Certificate issued',
  qa_reply: 'Q&A reply',
  instructor_announcement: 'Instructor announcement',
  admin_announcement: 'Platform announcement',
  badge_earned: 'Badge earned',
};

function Preferences() {
  const [prefs, setPrefs] = useState(null);
  const [error, setError] = useState('');
  const [savingType, setSavingType] = useState(null);

  useEffect(() => {
    notificationService
      .getPreferences()
      .then((data) => setPrefs(Array.isArray(data) ? data : data?.preferences || []))
      .catch((err) => setError(err.message));
  }, []);

  const toggle = async (type, field) => {
    const current = prefs.find((p) => p.notification_type === type);
    const nextValue = !current[field];
    setSavingType(type);
    setPrefs((list) => list.map((p) => (p.notification_type === type ? { ...p, [field]: nextValue } : p)));
    try {
      await notificationService.updatePreferences([{ notification_type: type, [field]: nextValue }]);
    } catch (err) {
      setError(err.message);
      setPrefs((list) => list.map((p) => (p.notification_type === type ? { ...p, [field]: !nextValue } : p)));
    } finally {
      setSavingType(null);
    }
  };

  return (
    <Card>
      <h2 className="text-base font-semibold text-brown-soft">Delivery preferences</h2>
      <p className="mt-1 text-sm text-brown-muted">Choose what reaches you in the app and by email.</p>
      {error && (
        <div className="mt-4">
          <ErrorMessage message={error} />
        </div>
      )}
      {!prefs ? (
        <Loader />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-brown-muted">
                <th className="py-2 font-medium">Type</th>
                <th className="w-20 py-2 text-center font-medium">In app</th>
                <th className="w-20 py-2 text-center font-medium">Email</th>
              </tr>
            </thead>
            <tbody>
              {prefs.map((p) => (
                <tr key={p.notification_type} className="border-t border-mocha-border/70">
                  <td className="py-2.5 text-brown-soft">{TYPE_LABELS[p.notification_type] || p.notification_type}</td>
                  {['in_app_enabled', 'email_enabled'].map((field) => (
                    <td key={field} className="py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(p[field])}
                        disabled={savingType === p.notification_type}
                        onChange={() => toggle(p.notification_type, field)}
                        className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
                        aria-label={`${TYPE_LABELS[p.notification_type] || p.notification_type}: ${field === 'email_enabled' ? 'email' : 'in app'}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function Notifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await notificationService.list({ unreadOnly: filter === 'unread', limit: 100 }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const unread = items.filter((n) => !n.is_read).length;

  const open = (item) => {
    if (!item.is_read) {
      notificationService.markAsRead(item.id).catch(() => {});
      setItems((list) => list.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
    }
    if (item.link_url?.startsWith('/')) navigate(item.link_url);
  };

  const remove = async (id) => {
    const previous = items;
    setItems((list) => list.filter((n) => n.id !== id));
    try {
      await notificationService.remove(id);
    } catch (err) {
      setItems(previous);
      setError(err.message);
    }
  };

  const markAll = async () => {
    try {
      await notificationService.markAllAsRead();
      setItems((list) => (filter === 'unread' ? [] : list.map((n) => ({ ...n, is_read: true }))));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <PageContainer
      title="Notifications"
      actions={
        unread > 0 && (
          <Button variant="secondary" size="sm" onClick={markAll}>
            Mark all as read
          </Button>
        )
      }
    >
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Card padded={false}>
          <div className="flex gap-1 border-b border-mocha-border px-4 pt-3">
            {[
              ['all', 'All'],
              ['unread', 'Unread'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`-mb-px border-b-2 px-3 pb-2.5 text-sm ${
                  filter === value
                    ? 'border-burgundy font-medium text-burgundy'
                    : 'border-transparent text-brown-muted hover:text-brown-soft'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {error && (
            <div className="p-4">
              <ErrorMessage message={error} onRetry={load} />
            </div>
          )}

          {loading ? (
            <Loader />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Icon name="bell" />}
              title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
              description="Updates about your courses and account will show up here."
            />
          ) : (
            <ul>
              {items.map((item) => (
                <li
                  key={item.id}
                  className="group flex items-start gap-3 border-b border-mocha-border/70 px-4 py-3.5 last:border-0"
                >
                  <span
                    className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.is_read ? 'bg-transparent' : 'bg-burgundy'}`}
                  />
                  <button type="button" onClick={() => open(item)} className="min-w-0 flex-1 text-left">
                    <p className={`text-sm ${item.is_read ? 'text-brown-soft' : 'font-medium text-brown-soft'}`}>
                      {item.title}
                    </p>
                    {item.message && <p className="mt-0.5 text-sm text-brown-muted">{item.message}</p>}
                    <p className="mt-1 text-xs text-cosmic-dark" title={formatDateTime(item.created_at)}>
                      {TYPE_LABELS[item.type] || item.type} · {formatRelativeTime(item.created_at)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className="rounded-md p-1.5 text-brown-muted opacity-0 hover:bg-mocha-surface hover:text-red-700 focus:opacity-100 group-hover:opacity-100"
                    aria-label="Delete notification"
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div>
          <Preferences />
        </div>
      </div>
    </PageContainer>
  );
}
