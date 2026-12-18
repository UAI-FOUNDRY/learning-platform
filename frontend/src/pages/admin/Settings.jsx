import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import ErrorMessage from '../../components/common/ErrorMessage';

const CATEGORY_LABELS = {
  general: 'General',
  users: 'Users and sign-up',
  courses: 'Courses',
  certificates: 'Certificates',
  notifications: 'Notifications',
  security: 'Security',
  content: 'Content',
  gamification: 'Points and badges',
  coding: 'Coding exercises',
  ai: 'AI tutor',
};

function humanize(key) {
  const last = key.split('.').slice(1).join(' ') || key;
  return last.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function SettingField({ setting, value, onChange }) {
  const id = `setting-${setting.key}`;
  const original = setting.value;

  if (typeof original === 'boolean') {
    return (
      <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-4">
        <span>
          <span className="block text-sm font-medium text-brown-soft">{humanize(setting.key)}</span>
          {setting.description && <span className="block text-xs text-brown-muted">{setting.description}</span>}
        </span>
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-5 w-5 shrink-0 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
        />
      </label>
    );
  }

  const isNumber = typeof original === 'number';
  const isList = Array.isArray(original);
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-brown-soft">
        {humanize(setting.key)}
      </label>
      {setting.description && <p className="text-xs text-brown-muted">{setting.description}</p>}
      <input
        id={id}
        type={isNumber ? 'number' : 'text'}
        value={isList ? (value || []).join(', ') : (value ?? '')}
        onChange={(e) => {
          const raw = e.target.value;
          if (isNumber) onChange(raw === '' ? '' : Number(raw));
          else if (isList)
            onChange(
              raw
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            );
          else onChange(raw);
        }}
        placeholder={isList ? 'Comma separated' : undefined}
        className="mt-1.5 w-full max-w-md rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
      />
    </div>
  );
}

function SystemStatus() {
  const [status, setStatus] = useState(null);
  const [testResult, setTestResult] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    adminService
      .getSystemStatus()
      .then(setStatus)
      .catch(() => setStatus({}));
  }, []);

  const sendTest = async () => {
    setSending(true);
    setTestResult(null);
    try {
      setTestResult(await adminService.sendTestEmail());
    } catch (err) {
      setTestResult({ sent: false, note: err.message });
    } finally {
      setSending(false);
    }
  };

  if (!status) {
    return (
      <Card>
        <Loader />
      </Card>
    );
  }
  const email = status.email || {};
  const storage = status.storage || {};

  return (
    <Card>
      <h2 className="text-sm font-semibold text-brown-soft">Services</h2>
      <dl className="mt-3 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-brown-muted">Email</dt>
          <dd className="flex items-center gap-2">
            <span className="text-brown-soft">{email.backend || '—'}</span>
            {email.delivers_real_email ? (
              <Badge tone="success">Sending</Badge>
            ) : (
              <Badge tone="warning">Not delivering</Badge>
            )}
          </dd>
        </div>
        {email.from && (
          <div className="flex justify-between gap-3">
            <dt className="text-brown-muted">From address</dt>
            <dd className="truncate text-brown-soft">{email.from}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-brown-muted">File storage</dt>
          <dd className="text-brown-soft">{storage.backend || '—'}</dd>
        </div>
      </dl>
      <Button variant="secondary" size="sm" className="mt-4 w-full" onClick={sendTest} loading={sending}>
        Send me a test email
      </Button>
      {testResult && (
        <p className={`mt-2 text-xs ${testResult.sent ? 'text-emerald-700' : 'text-amber-800'}`}>
          {testResult.sent ? `Sent to ${testResult.to}. ` : ''}
          {testResult.note}
        </p>
      )}
      <p className="mt-4 text-xs text-brown-muted">
        Email and storage are configured in the server's environment file, not on this page.
      </p>
    </Card>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [values, setValues] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const list = await adminService.getSettings();
      setSettings(list);
      setValues(Object.fromEntries(list.map((s) => [s.key, s.value])));
    } catch (err) {
      setError(err.message);
      setSettings([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const changed = useMemo(
    () => (settings || []).filter((s) => JSON.stringify(values[s.key]) !== JSON.stringify(s.value)).map((s) => s.key),
    [settings, values]
  );

  const grouped = useMemo(() => {
    const map = {};
    (settings || []).forEach((s) => {
      (map[s.category] = map[s.category] || []).push(s);
    });
    return Object.entries(map);
  }, [settings]);

  const save = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await adminService.updateSettings(
        Object.fromEntries(changed.map((k) => [k, values[k] === '' ? null : values[k]]))
      );
      setNotice(`Saved ${changed.length} setting${changed.length === 1 ? '' : 's'}.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (settings === null) return <Loader fullPage />;

  return (
    <PageContainer title="Settings" subtitle="Platform-wide options. Changes apply as soon as you save.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <ErrorMessage message={error} onRetry={load} />
          {grouped.map(([category, items]) => (
            <Card key={category}>
              <h2 className="text-base font-semibold text-brown-soft">
                {CATEGORY_LABELS[category] || humanize(`x.${category}`)}
              </h2>
              <div className="mt-4 space-y-5">
                {items.map((s) => (
                  <SettingField
                    key={s.key}
                    setting={s}
                    value={values[s.key]}
                    onChange={(v) => setValues((prev) => ({ ...prev, [s.key]: v }))}
                  />
                ))}
              </div>
            </Card>
          ))}
        </div>
        <div>
          <div className="space-y-6 lg:sticky lg:top-20">
            <Card>
              <p className="text-sm text-brown-muted">
                {changed.length
                  ? `${changed.length} unsaved change${changed.length === 1 ? '' : 's'}`
                  : 'No unsaved changes'}
              </p>
              <div className="mt-3 flex gap-2">
                <Button onClick={save} loading={saving} disabled={!changed.length} className="flex-1">
                  Save changes
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setValues(Object.fromEntries(settings.map((s) => [s.key, s.value])))}
                  disabled={!changed.length}
                >
                  Reset
                </Button>
              </div>
              {notice && <p className="mt-2 text-sm text-emerald-700">{notice}</p>}
            </Card>
            <SystemStatus />
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
