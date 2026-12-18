import React, { useCallback, useEffect, useState } from 'react';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import { Table, TH, TD, TR, SearchInput, selectClass } from '../../components/admin/Table';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDateTime } from '../../utils/formatDate';
import { auditText } from '../../utils/auditText';

const PAGE = 50;
const ENTITY_TYPES = ['user', 'course', 'review', 'certificate', 'platform_settings'];

function toCsv(rows, columns) {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [
    columns.map((c) => c.label).join(','),
    ...rows.map((r) => columns.map((c) => escape(c.get(r))).join(',')),
  ].join('\n');
}

function downloadCsv(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Pager({ page, setPage, count }) {
  return (
    <div className="flex justify-end gap-2 border-t border-mocha-border px-4 py-3">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
        Newer
      </Button>
      <Button size="sm" variant="secondary" disabled={count < PAGE} onClick={() => setPage((p) => p + 1)}>
        Older
      </Button>
    </div>
  );
}

const AUDIT_COLUMNS = [
  { label: 'Time', get: (r) => r.created_at },
  { label: 'Actor', get: (r) => r.actor_name || '' },
  { label: 'Action', get: (r) => r.action },
  { label: 'Entity type', get: (r) => r.entity_type || '' },
  { label: 'Entity id', get: (r) => r.entity_id || '' },
  { label: 'IP address', get: (r) => r.ip_address || '' },
  { label: 'Changes', get: (r) => (r.changes ? JSON.stringify(r.changes) : '') },
];

function AuditLog() {
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const debouncedAction = useDebounce(action, 400);
  const [entity, setEntity] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setRows(null);
    try {
      setRows(
        await adminService.getAuditLogs({
          page,
          limit: PAGE,
          action: debouncedAction.trim() || undefined,
          entity_type: entity || undefined,
        })
      );
    } catch (err) {
      setError(err.message);
      setRows([]);
    }
  }, [page, debouncedAction, entity]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedAction, entity]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput
          value={action}
          onChange={setAction}
          placeholder="Action starts with, e.g. course."
          className="flex-1"
        />
        <select
          value={entity}
          onChange={(e) => setEntity(e.target.value)}
          aria-label="Entity type"
          className={selectClass}
        >
          <option value="">Everything</option>
          {ENTITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {t.replace('_', ' ')}
            </option>
          ))}
        </select>
        <Button
          variant="secondary"
          disabled={!rows?.length}
          onClick={() => downloadCsv('audit-log.csv', toCsv(rows, AUDIT_COLUMNS))}
        >
          Export CSV
        </Button>
      </div>
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false}>
        {rows === null ? (
          <Loader />
        ) : rows.length === 0 ? (
          <EmptyState title="No matching entries" />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Time</TH>
                <TH>Actor</TH>
                <TH>Action</TH>
                <TH>Target</TH>
                <TH>Changes</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD className="whitespace-nowrap text-brown-muted">{formatDateTime(r.created_at)}</TD>
                  <TD>{r.actor_name || 'System'}</TD>
                  <TD>
                    <span className="block">{auditText(r.action)}</span>
                    <span className="font-mono text-[11px] text-brown-muted">{r.action}</span>
                  </TD>
                  <TD className="text-brown-muted">
                    {r.entity_type}
                    {r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ''}
                  </TD>
                  <TD
                    className="max-w-xs truncate font-mono text-xs text-brown-muted"
                    title={r.changes ? JSON.stringify(r.changes) : ''}
                  >
                    {r.changes ? JSON.stringify(r.changes) : '—'}
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
        <Pager page={page} setPage={setPage} count={rows?.length || 0} />
      </Card>
    </div>
  );
}

function LoginHistory() {
  const [rows, setRows] = useState(null);
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState('');
  const debouncedEmail = useDebounce(email, 400);
  const [outcome, setOutcome] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setRows(null);
    try {
      setRows(
        await adminService.getLoginHistory({
          page,
          limit: PAGE,
          email: debouncedEmail.trim() || undefined,
          success: outcome === '' ? undefined : outcome === 'success',
        })
      );
    } catch (err) {
      setError(err.message);
      setRows([]);
    }
  }, [page, debouncedEmail, outcome]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [debouncedEmail, outcome]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput value={email} onChange={setEmail} placeholder="Email" className="flex-1" />
        <select
          value={outcome}
          onChange={(e) => setOutcome(e.target.value)}
          aria-label="Outcome"
          className={selectClass}
        >
          <option value="">All attempts</option>
          <option value="success">Successful</option>
          <option value="failed">Failed</option>
        </select>
      </div>
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false}>
        {rows === null ? (
          <Loader />
        ) : rows.length === 0 ? (
          <EmptyState title="No sign-in attempts found" />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Time</TH>
                <TH>Email</TH>
                <TH>Result</TH>
                <TH>IP address</TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <TR key={r.id}>
                  <TD className="whitespace-nowrap text-brown-muted">{formatDateTime(r.created_at)}</TD>
                  <TD>{r.email}</TD>
                  <TD>
                    {r.success ? (
                      <Badge tone="success">Signed in</Badge>
                    ) : (
                      <Badge tone="danger">{(r.failure_reason || 'failed').replace(/_/g, ' ')}</Badge>
                    )}
                  </TD>
                  <TD className="font-mono text-xs text-brown-muted">{r.ip_address || '—'}</TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
        <Pager page={page} setPage={setPage} count={rows?.length || 0} />
      </Card>
    </div>
  );
}

export default function ActivityLogs() {
  const [tab, setTab] = useState('audit');
  return (
    <PageContainer title="Activity log" subtitle="What administrators changed, and every sign-in attempt.">
      <div className="mb-6 flex gap-1 border-b border-mocha-border">
        {[
          ['audit', 'Admin actions'],
          ['logins', 'Sign-ins'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`-mb-px border-b-2 px-4 pb-2.5 text-sm ${
              tab === value
                ? 'border-burgundy font-medium text-burgundy'
                : 'border-transparent text-brown-muted hover:text-brown-soft'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'audit' ? <AuditLog /> : <LoginHistory />}
    </PageContainer>
  );
}
