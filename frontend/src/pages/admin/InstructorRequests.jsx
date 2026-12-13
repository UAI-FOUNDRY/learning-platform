import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { instructorRequestService, isRequestsUnavailable } from '../../services/instructorRequestService';
import { useDebounce } from '../../hooks/useDebounce';
import PageContainer from '../../components/layout/PageContainer';
import { Table, TH, TD } from '../../components/admin/Table';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import Loader from '../../components/common/Loader';
import Modal from '../../components/common/Modal';
import { ToastStack, useToasts } from '../../components/common/Toast';
import { formatDateTime } from '../../utils/formatDate';

const TABS = [
  { value: 'pending', label: 'Pending', tone: 'warning' },
  { value: 'approved', label: 'Approved', tone: 'success' },
  { value: 'rejected', label: 'Rejected', tone: 'danger' },
];
const TONE = Object.fromEntries(TABS.map((t) => [t.value, t.tone]));
const PAGE_SIZE = 20;
const MIN_REASON = 10;

function StatusBadge({ status }) {
  return <Badge tone={TONE[status] || 'neutral'}>{status ? status[0].toUpperCase() + status.slice(1) : '—'}</Badge>;
}

function SafeLink({ href }) {
  if (!href) return <span className="text-brown-muted">Not provided</span>;
  const safe = /^https?:\/\//i.test(href);
  if (!safe) return <span className="break-all">{href}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex items-center gap-1 break-all font-medium text-burgundy hover:underline"
    >
      {href} <Icon name="external" className="h-3.5 w-3.5 shrink-0" />
    </a>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-brown-muted">{label}</dt>
      <dd className="mt-1 text-sm text-brown-soft">{children}</dd>
    </div>
  );
}

/** Honest placeholder shown while the server has no request storage (Stage 1). */
function NotConnected({ onRetry }) {
  return (
    <Card>
      <EmptyState
        icon={<Icon name="clipboard" />}
        title="Instructor requests are not connected yet"
        description="The review workflow is in place, but the server cannot store instructor requests until the database part of this feature is released. Nothing shown here has been saved or approved."
        action={
          <Button variant="secondary" onClick={onRetry}>
            Check again
          </Button>
        }
      />
    </Card>
  );
}

export default function InstructorRequests() {
  const [searchParams, setSearchParams] = useSearchParams();
  const statusParam = searchParams.get('status');
  const status = TABS.some((t) => t.value === statusParam) ? statusParam : 'pending';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebounce(search.trim(), 350);

  const [data, setData] = useState(null); // { items, total, total_pages }
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [unavailable, setUnavailable] = useState(false);

  const [selected, setSelected] = useState(null); // request shown in the details modal
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [canReapply, setCanReapply] = useState(true);
  const [acting, setActing] = useState(false);

  const { toasts, showToast, dismissToast } = useToasts();
  const requestSeq = useRef(0);

  const updateParams = useCallback(
    (changes) => {
      const next = new URLSearchParams(searchParams);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === undefined || value === null || value === '' || (key === 'page' && value === 1)) next.delete(key);
        else next.set(key, String(value));
      });
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  // Keep ?q= in the URL in step with the (debounced) search box; a new search starts at page 1.
  useEffect(() => {
    if ((searchParams.get('q') || '') !== debouncedSearch) updateParams({ q: debouncedSearch, page: 1 });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError('');
    try {
      const [list, totals] = await Promise.all([
        instructorRequestService.list({ status, q: searchParams.get('q') || undefined, page, limit: PAGE_SIZE }),
        instructorRequestService.counts(),
      ]);
      if (seq !== requestSeq.current) return;
      setUnavailable(false);
      setData(list);
      setCounts(totals);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      if (isRequestsUnavailable(err)) {
        setUnavailable(true);
        setData(null);
        setCounts(null);
      } else {
        setError(err.message || 'Could not load instructor requests.');
      }
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  }, [status, page, searchParams]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetails = async (item) => {
    setSelected(item);
    setDetailsLoading(true);
    try {
      setSelected(await instructorRequestService.get(item.id));
    } catch (err) {
      if (err.status === 404) {
        showToast('This request no longer exists.', 'error');
        setSelected(null);
        load();
      } else {
        showToast(err.message || 'Could not load the full request.', 'error');
      }
    } finally {
      setDetailsLoading(false);
    }
  };

  const afterDecision = (result, fallback) => {
    showToast(result?.message || fallback, 'success');
    if (result && result.email_sent === false) {
      showToast('The decision was saved, but the applicant email could not be sent.', 'error');
    }
    setSelected(null);
    instructorRequestService.announceChange();
    load();
  };

  const decisionError = (err) => {
    if (err.status === 409) {
      showToast(err.message || 'This request has already been reviewed.', 'error');
      setSelected(null);
      load();
    } else if (isRequestsUnavailable(err)) {
      showToast('Not saved: instructor request storage is not connected yet.', 'error');
    } else {
      showToast(err.message || 'Something went wrong. Nothing was changed.', 'error');
    }
  };

  const approve = async () => {
    if (!confirmApprove) return;
    setActing(true);
    try {
      const result = await instructorRequestService.approve(confirmApprove.id);
      setConfirmApprove(null);
      afterDecision(result, `${confirmApprove.full_name} is now an instructor.`);
    } catch (err) {
      setConfirmApprove(null);
      decisionError(err);
    } finally {
      setActing(false);
    }
  };

  const openReject = (item) => {
    setRejecting(item);
    setReason('');
    setReasonError('');
    setCanReapply(true);
  };

  const reject = async () => {
    const clean = reason.trim();
    if (clean.length < MIN_REASON) {
      setReasonError(`Give the applicant a reason of at least ${MIN_REASON} characters.`);
      return;
    }
    setActing(true);
    try {
      const result = await instructorRequestService.reject(rejecting.id, clean, canReapply);
      setRejecting(null);
      afterDecision(result, 'Request rejected.');
    } catch (err) {
      if (err.status === 422) setReasonError(err.message);
      else {
        setRejecting(null);
        decisionError(err);
      }
    } finally {
      setActing(false);
    }
  };

  const items = data?.items || [];
  const totalPages = data?.total_pages || 0;
  const activeTab = TABS.find((t) => t.value === status);

  return (
    <PageContainer
      title="Instructor requests"
      subtitle="People who applied to teach. Approving creates their instructor account; they sign in with the password they chose."
      actions={
        <Button variant="secondary" onClick={load} disabled={loading} aria-label="Refresh requests">
          {loading ? 'Refreshing…' : 'Refresh'}
        </Button>
      }
    >
      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Tabs */}
      <div role="tablist" aria-label="Request status" className="mb-4 flex gap-1 border-b border-mocha-border">
        {TABS.map((tab) => {
          const active = tab.value === status;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateParams({ status: tab.value === 'pending' ? '' : tab.value, page: 1 })}
              className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 ${
                active ? 'border-burgundy text-burgundy' : 'border-transparent text-brown-muted hover:text-brown-soft'
              }`}
            >
              {tab.label}
              {counts && (
                <span
                  className={`rounded-full px-1.5 text-xs ${active ? 'bg-burgundy/10' : 'bg-mocha-surface'}`}
                  aria-label={`${counts[tab.value]} ${tab.label.toLowerCase()}`}
                >
                  {counts[tab.value]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="mb-4 relative max-w-md">
        <Icon
          name="search"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cosmic-dark"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or email"
          aria-label="Search by applicant name or email"
          className="w-full rounded-lg border border-mocha-border bg-white py-2 pl-9 pr-3 text-sm text-brown-soft placeholder:text-cosmic-dark focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
        />
      </div>

      <ErrorMessage message={error} onRetry={load} />

      {unavailable ? (
        <NotConnected onRetry={load} />
      ) : loading && !data ? (
        <Loader />
      ) : items.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Icon name="users" />}
            title={searchParams.get('q') ? 'No matching requests' : `No ${activeTab.label.toLowerCase()} requests`}
            description={
              searchParams.get('q')
                ? 'Try a different name or email.'
                : status === 'pending'
                  ? 'New instructor applications will appear here.'
                  : 'Reviewed requests will appear here.'
            }
          />
        </Card>
      ) : (
        <Card padded={false} className={loading ? 'opacity-60 transition-opacity' : ''}>
          <Table>
            <thead className="border-b border-mocha-border bg-mocha-surface/50">
              <tr>
                <TH>Applicant</TH>
                <TH>Qualification</TH>
                <TH>Submitted</TH>
                <TH>Status</TH>
                <TH align="right">Actions</TH>
              </tr>
            </thead>
            <tbody className="divide-y divide-mocha-border">
              {items.map((item) => (
                <tr key={item.id}>
                  <TD>
                    <p className="font-medium">{item.full_name}</p>
                    <p className="text-xs text-brown-muted">{item.email}</p>
                  </TD>
                  <TD className="max-w-xs">
                    <p className="truncate" title={item.qualification}>
                      {item.qualification}
                    </p>
                  </TD>
                  <TD className="whitespace-nowrap text-brown-muted">{formatDateTime(item.submitted_at)}</TD>
                  <TD>
                    <StatusBadge status={item.status} />
                  </TD>
                  <TD align="right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="secondary" onClick={() => openDetails(item)}>
                        View
                      </Button>
                      {item.status === 'pending' && (
                        <>
                          <Button size="sm" onClick={() => setConfirmApprove(item)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openReject(item)}>
                            Reject
                          </Button>
                        </>
                      )}
                    </div>
                  </TD>
                </tr>
              ))}
            </tbody>
          </Table>

          {totalPages > 1 && (
            <nav
              aria-label="Pagination"
              className="flex items-center justify-between gap-3 border-t border-mocha-border px-4 py-3 text-sm"
            >
              <span className="text-brown-muted">
                Page {page} of {totalPages} · {data.total} request{data.total === 1 ? '' : 's'}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1 || loading}
                  onClick={() => updateParams({ page: page - 1 })}
                >
                  <Icon name="chevronLeft" className="h-4 w-4" /> Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages || loading}
                  onClick={() => updateParams({ page: page + 1 })}
                >
                  Next <Icon name="chevronRight" className="h-4 w-4" />
                </Button>
              </div>
            </nav>
          )}
        </Card>
      )}

      {/* Details */}
      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Instructor request"
        size="lg"
        footer={
          selected?.status === 'pending' ? (
            <>
              <Button variant="outline" onClick={() => openReject(selected)} disabled={detailsLoading}>
                Reject
              </Button>
              <Button onClick={() => setConfirmApprove(selected)} disabled={detailsLoading}>
                Approve
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Close
            </Button>
          )
        }
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-brown-soft">{selected.full_name}</p>
                <a href={`mailto:${selected.email}`} className="text-sm text-burgundy hover:underline">
                  {selected.email}
                </a>
              </div>
              <StatusBadge status={selected.status} />
            </div>
            {detailsLoading && <p className="text-xs text-brown-muted">Loading full details…</p>}
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label="Qualification / headline">{selected.qualification}</Field>
              <Field label="Submitted">{formatDateTime(selected.submitted_at)}</Field>
              <div className="sm:col-span-2">
                <Field label="Teaching experience">
                  <p className="whitespace-pre-line leading-relaxed">{selected.teaching_experience}</p>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Portfolio / LinkedIn">
                  <SafeLink href={selected.portfolio_url} />
                </Field>
              </div>
              {selected.reviewed_at && (
                <Field label="Reviewed">
                  {formatDateTime(selected.reviewed_at)}
                  {selected.reviewed_by?.full_name && ` by ${selected.reviewed_by.full_name}`}
                </Field>
              )}
              {selected.status === 'rejected' && selected.rejection_reason && (
                <div className="sm:col-span-2">
                  <Field label="Rejection reason">
                    <p className="whitespace-pre-line">{selected.rejection_reason}</p>
                  </Field>
                </div>
              )}
            </dl>
          </div>
        )}
      </Modal>

      {/* Approve confirmation */}
      <ConfirmDialog
        isOpen={Boolean(confirmApprove)}
        onCancel={() => !acting && setConfirmApprove(null)}
        onConfirm={approve}
        loading={acting}
        variant="primary"
        title="Approve instructor access?"
        confirmLabel="Approve"
        message={
          confirmApprove
            ? `This creates an instructor account for ${confirmApprove.full_name} (${confirmApprove.email}) and emails them that they can sign in with their original password.`
            : ''
        }
      />

      {/* Reject with mandatory reason */}
      <Modal
        isOpen={Boolean(rejecting)}
        onClose={() => !acting && setRejecting(null)}
        title="Reject instructor request"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)} disabled={acting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={reject} loading={acting} disabled={reason.trim().length < MIN_REASON}>
              Reject request
            </Button>
          </>
        }
      >
        {rejecting && (
          <div className="space-y-4">
            <p className="text-sm text-brown-muted">
              {rejecting.full_name} ({rejecting.email}) will receive this reason by email and see it when they try to
              sign in.
            </p>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reject-reason" className="text-sm font-medium text-brown-soft">
                Reason <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="reject-reason"
                rows={5}
                value={reason}
                maxLength={2000}
                required
                aria-invalid={Boolean(reasonError)}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError('');
                }}
                placeholder="Explain what is missing or why the request cannot be approved."
                className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-brown-soft placeholder:text-cosmic-dark focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 ${
                  reasonError ? 'border-red-400' : 'border-mocha-border'
                }`}
              />
              {reasonError ? (
                <span className="text-xs text-red-700">{reasonError}</span>
              ) : (
                <span className="text-xs text-brown-muted">
                  Required · at least {MIN_REASON} characters ({reason.trim().length}/2000)
                </span>
              )}
            </div>
            <label className="flex items-start gap-2 text-sm text-brown-soft select-none">
              <input
                type="checkbox"
                checked={canReapply}
                onChange={(e) => setCanReapply(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
              />
              <span>Allow this applicant to submit a new request later</span>
            </label>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
