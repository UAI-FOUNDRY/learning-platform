import React, { useCallback, useEffect, useState } from 'react';
import { organizationService } from '../../services/organizationService';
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
import StatCard from '../../components/common/StatCard';
import Icon from '../../components/common/Icon';

const FIELD =
  'w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';

const ORG_TYPES = {
  university: 'University',
  college: 'College',
  school: 'School',
  training_institute: 'Training institute',
  company: 'Company',
  other: 'Other',
};
const MEMBER_ROLES = { admin: 'Admin', instructor: 'Instructor', learner: 'Learner', member: 'Member' };

function OrgDialog({ isOpen, onClose, onSaved, org }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm({
      name: org?.name || '',
      org_type: org?.org_type || 'university',
      domain: org?.domain || '',
      description: org?.description || '',
      status: org?.status || 'active',
    });
  }, [isOpen, org]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Enter a name.');
    setSaving(true);
    setError('');
    const body = {
      name: form.name.trim(),
      org_type: form.org_type,
      domain: form.domain.trim() || null,
      description: form.description.trim() || null,
    };
    try {
      onSaved(
        org
          ? await organizationService.update(org.id, { ...body, status: form.status })
          : await organizationService.create(body)
      );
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
      title={org ? 'Edit organization' : 'New organization'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="org-form" loading={saving}>
            {org ? 'Save changes' : 'Create organization'}
          </Button>
        </>
      }
    >
      <form id="org-form" onSubmit={submit} className="space-y-4">
        <ErrorMessage message={error} />
        <Input label="Name" value={form.name || ''} onChange={set('name')} required maxLength={255} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="org-type" className="mb-1 block text-sm font-medium text-brown-soft">
              Type
            </label>
            <select id="org-type" className={FIELD} value={form.org_type} onChange={set('org_type')}>
              {Object.entries(ORG_TYPES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          {org && (
            <div>
              <label htmlFor="org-status" className="mb-1 block text-sm font-medium text-brown-soft">
                Status
              </label>
              <select id="org-status" className={FIELD} value={form.status} onChange={set('status')}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          )}
        </div>
        <Input
          label="Email domain (optional)"
          placeholder="example.edu"
          value={form.domain || ''}
          onChange={set('domain')}
          hint="Used to recognise members by their email address."
        />
        <div>
          <label htmlFor="org-description" className="mb-1 block text-sm font-medium text-brown-soft">
            Description (optional)
          </label>
          <textarea
            id="org-description"
            rows={3}
            className={FIELD}
            value={form.description || ''}
            onChange={set('description')}
          />
        </div>
      </form>
    </Modal>
  );
}

function OrgDetail({ org, onClose, onChanged }) {
  const [stats, setStats] = useState(undefined);
  const [members, setMembers] = useState(undefined);
  const [form, setForm] = useState({ email: '', member_role: 'member', designation: '' });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    if (!org) return;
    setError('');
    organizationService.getStats(org.id).then(setStats, () => setStats(null));
    organizationService.listMembers(org.id).then(setMembers, () => setMembers(null));
  }, [org]);

  useEffect(() => {
    setStats(undefined);
    setMembers(undefined);
    load();
  }, [load]);

  const add = async (e) => {
    e.preventDefault();
    if (!form.email.trim()) return setError('Enter the email of an existing user.');
    setAdding(true);
    setError('');
    try {
      const m = await organizationService.addMember(org.id, {
        email: form.email.trim(),
        member_role: form.member_role,
        designation: form.designation.trim() || null,
      });
      setMembers((list) => [...(list || []), m]);
      setForm({ email: '', member_role: 'member', designation: '' });
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  };

  const changeRole = async (m, role) => {
    setError('');
    try {
      const updated = await organizationService.updateMember(org.id, m.id, { member_role: role });
      setMembers((list) => list.map((x) => (x.id === m.id ? updated : x)));
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (m) => {
    setError('');
    try {
      await organizationService.removeMember(org.id, m.id);
      setMembers((list) => list.filter((x) => x.id !== m.id));
      onChanged();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Modal isOpen={Boolean(org)} onClose={onClose} size="xl" title={org?.name || ''}>
      <div className="space-y-5">
        <ErrorMessage message={error} />
        {stats === undefined ? (
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : stats === null ? (
          <p className="text-sm text-brown-muted">Couldn't load the numbers for this organization.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-4">
            <StatCard label="Members" value={stats.members_total} />
            <StatCard label="Courses" value={stats.courses_total} hint={`${stats.courses_published} published`} />
            <StatCard
              label="Enrollments"
              value={stats.enrollments_total}
              hint={`${stats.enrollments_completed} completed`}
            />
            <StatCard label="Certificates" value={stats.certificates_issued} />
          </div>
        )}

        <section aria-labelledby="members-heading" className="space-y-3">
          <h3 id="members-heading" className="font-semibold text-brown-soft">
            Members
          </h3>
          {members === undefined ? (
            <Skeleton className="h-24" />
          ) : members === null ? (
            <p className="text-sm text-brown-muted">
              Couldn't load members.{' '}
              <button type="button" onClick={load} className="font-medium text-burgundy hover:underline">
                Try again
              </button>
            </p>
          ) : members.length === 0 ? (
            <p className="text-sm text-brown-muted">No members yet.</p>
          ) : (
            <ul className="divide-y divide-mocha-border rounded-lg border border-mocha-border">
              {members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-brown-soft">{m.full_name || m.email}</p>
                    <p className="truncate text-xs text-brown-muted">
                      {m.email}
                      {m.designation && ` · ${m.designation}`}
                    </p>
                  </div>
                  <label className="sr-only" htmlFor={`role-${m.id}`}>
                    Role of {m.full_name || m.email}
                  </label>
                  <select
                    id={`role-${m.id}`}
                    className={`${FIELD} w-36`}
                    value={m.member_role}
                    onChange={(e) => changeRole(m, e.target.value)}
                  >
                    {Object.entries(MEMBER_ROLES).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <Button size="sm" variant="ghost" onClick={() => remove(m)}>
                    <Icon name="trash" className="h-4 w-4" />
                    <span className="sr-only">Remove {m.full_name || m.email}</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <form
            onSubmit={add}
            className="grid gap-3 rounded-lg bg-mocha-surface p-3 sm:grid-cols-[1fr_9rem_1fr_auto] sm:items-end"
          >
            <Input
              label="Add member by email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <div>
              <label htmlFor="new-member-role" className="mb-1 block text-sm font-medium text-brown-soft">
                Role
              </label>
              <select
                id="new-member-role"
                className={FIELD}
                value={form.member_role}
                onChange={(e) => setForm((f) => ({ ...f, member_role: e.target.value }))}
              >
                {Object.entries(MEMBER_ROLES).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <Input
              label="Designation (optional)"
              value={form.designation}
              onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
            />
            <Button type="submit" loading={adding}>
              Add
            </Button>
          </form>
          <p className="text-xs text-brown-muted">The person must already have an account on the platform.</p>
        </section>
      </div>
    </Modal>
  );
}

export default function Organizations() {
  const [orgs, setOrgs] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(undefined);
  const [viewing, setViewing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setOrgs(await organizationService.list({ limit: 100 }));
    } catch (err) {
      setError(err.message);
      setOrgs((o) => o ?? null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saved = (org) => {
    setOrgs((list) =>
      list.some((o) => o.id === org.id) ? list.map((o) => (o.id === org.id ? org : o)) : [org, ...list]
    );
    setEditing(undefined);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await organizationService.remove(toDelete.id);
      setOrgs((list) => list.filter((o) => o.id !== toDelete.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const q = search.trim().toLowerCase();
  const shown = (orgs || []).filter((o) => !q || o.name.toLowerCase().includes(q) || (o.domain || '').includes(q));

  return (
    <PageContainer
      title="Organizations"
      subtitle="Universities, colleges, schools and companies using the platform."
      actions={
        <Button onClick={() => setEditing(null)}>
          <Icon name="plus" className="h-4 w-4" />
          New organization
        </Button>
      }
    >
      {orgs === null && error ? (
        <ErrorMessage message={error} onRetry={load} />
      ) : orgs === null ? (
        <Card className="space-y-3" role="status" aria-label="Loading organizations">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </Card>
      ) : (
        <>
          <ErrorMessage message={error} />
          {orgs.length > 0 && (
            <div className="max-w-sm">
              <Input
                label="Search"
                placeholder="Name or domain"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          )}
          <Card padded={false}>
            {orgs.length === 0 ? (
              <EmptyState
                icon={<Icon name="building" />}
                title="No organizations yet"
                description="Add a university, school or company to group its members and courses."
                action={<Button onClick={() => setEditing(null)}>New organization</Button>}
              />
            ) : shown.length === 0 ? (
              <p className="p-4 text-sm text-brown-muted">No organizations match "{search}".</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-mocha-border text-left text-xs uppercase tracking-wide text-brown-muted">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Organization
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Type
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Members
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Courses
                      </th>
                      <th scope="col" className="px-4 py-3 font-medium">
                        Status
                      </th>
                      <th scope="col" className="px-4 py-3 text-right font-medium">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-mocha-border">
                    {shown.map((o) => (
                      <tr key={o.id}>
                        <th scope="row" className="min-w-[12rem] px-4 py-3 text-left font-medium text-brown-soft">
                          {o.name}
                          {o.domain && <span className="block text-xs font-normal text-brown-muted">{o.domain}</span>}
                        </th>
                        <td className="px-4 py-3 text-brown-muted">{ORG_TYPES[o.org_type] || o.org_type}</td>
                        <td className="px-4 py-3 tabular-nums text-brown-muted">{o.member_count}</td>
                        <td className="px-4 py-3 tabular-nums text-brown-muted">{o.course_count}</td>
                        <td className="px-4 py-3">
                          <Badge tone={o.status === 'active' ? 'success' : 'neutral'}>{o.status}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <Button size="sm" variant="ghost" onClick={() => setViewing(o)}>
                              Members<span className="sr-only"> of {o.name}</span>
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(o)}>
                              Edit<span className="sr-only"> {o.name}</span>
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setToDelete(o)}>
                              <Icon name="trash" className="h-4 w-4" />
                              <span className="sr-only">Delete {o.name}</span>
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

      <OrgDialog isOpen={editing !== undefined} org={editing} onClose={() => setEditing(undefined)} onSaved={saved} />
      <OrgDetail org={viewing} onClose={() => setViewing(null)} onChanged={load} />
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        title="Delete organization?"
        message={`"${toDelete?.name}" will be deleted. Its courses stay on the platform, just no longer linked to it.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </PageContainer>
  );
}
