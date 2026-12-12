import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Table, TH, TD, TR, Pagination, SearchInput, selectClass } from '../../components/admin/Table';
import { useDebounce } from '../../hooks/useDebounce';
import { formatDate } from '../../utils/formatDate';

const ROLE_LABELS = { learner: 'Learner', instructor: 'Instructor', super_admin: 'Administrator' };
const STATUS_TONES = { active: 'success', inactive: 'neutral', suspended: 'danger' };

function EditUserDialog({ user, isSelf, onClose, onSaved }) {
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({ full_name: user.full_name, email: user.email, role: user.role, status: user.status || 'active' });
      setError('');
    }
  }, [user]);

  const save = async () => {
    setSaving(true);
    setError('');
    const changes = Object.fromEntries(Object.entries(form).filter(([k, v]) => v !== user[k]));
    try {
      if (Object.keys(changes).length) await adminService.updateUser(user.id, changes);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <Modal
      isOpen={Boolean(user)}
      onClose={onClose}
      title="Edit user"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      {user && (
        <div className="space-y-4">
          <Input label="Full name" value={form.full_name || ''} onChange={set('full_name')} />
          <Input label="Email" type="email" value={form.email || ''} onChange={set('email')} />
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm font-medium text-brown-soft">
              Role
              <select
                value={form.role}
                onChange={set('role')}
                disabled={isSelf}
                className={`mt-1.5 w-full ${selectClass}`}
              >
                {Object.entries(ROLE_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-brown-soft">
              Status
              <select
                value={form.status}
                onChange={set('status')}
                disabled={isSelf}
                className={`mt-1.5 w-full ${selectClass}`}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </label>
          </div>
          {isSelf && <p className="text-xs text-brown-muted">You can't change your own role or status.</p>}
          <ErrorMessage message={error} />
        </div>
      )}
    </Modal>
  );
}

export default function Users({ fixedRole, title = 'Users', subtitle = 'Everyone with an account.' }) {
  const { user: me } = useAuth();
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState(fixedRole || '');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 350);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(
        await adminService.getUsers({ page, limit: 20, role: role || undefined, search: debounced.trim() || undefined })
      );
    } catch (err) {
      setError(err.message);
      setData({ users: [], total: 0, total_pages: 0 });
    }
  }, [page, role, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [role, debounced]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await adminService.deleteUser(toDelete.id);
      setToDelete(null);
      load();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const users = data?.users || [];

  return (
    <PageContainer title={title} subtitle={data ? `${subtitle} ${data.total} in total.` : subtitle}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or email" className="flex-1" />
        {!fixedRole && (
          <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role" className={selectClass}>
            <option value="">All roles</option>
            {Object.entries(ROLE_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        )}
      </div>
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false} className="mt-4">
        {data === null ? (
          <Loader />
        ) : users.length === 0 ? (
          <EmptyState title="No users found" />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <TH>Name</TH>
                  <TH>Email</TH>
                  {!fixedRole && <TH>Role</TH>}
                  <TH>Status</TH>
                  <TH>Joined</TH>
                  <TH align="right">
                    <span className="sr-only">Actions</span>
                  </TH>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <TR key={u.id}>
                    <TD className="font-medium">
                      {u.full_name}
                      {u.id === me?.id && <span className="ml-1.5 text-xs text-brown-muted">(you)</span>}
                    </TD>
                    <TD className="text-brown-muted">{u.email}</TD>
                    {!fixedRole && <TD>{ROLE_LABELS[u.role] || u.role}</TD>}
                    <TD>
                      <Badge tone={STATUS_TONES[u.status] || 'neutral'}>{u.status || 'active'}</Badge>
                    </TD>
                    <TD className="whitespace-nowrap text-brown-muted">{formatDate(u.created_at)}</TD>
                    <TD align="right" className="whitespace-nowrap">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(u)}>
                        Edit
                      </Button>
                      {u.id !== me?.id && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setToDelete(u)}
                          className="text-red-700 hover:bg-red-50"
                        >
                          Delete
                        </Button>
                      )}
                    </TD>
                  </TR>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} totalPages={data.total_pages} onChange={setPage} />
          </>
        )}
      </Card>

      <EditUserDialog
        user={editing}
        isSelf={editing?.id === me?.id}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete user?"
        message={`${toDelete?.full_name} (${toDelete?.email}) will be permanently deleted. To block access but keep their history, set their status to Suspended instead.`}
        confirmLabel="Delete user"
      />
    </PageContainer>
  );
}
