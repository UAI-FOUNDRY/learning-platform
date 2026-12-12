import React, { useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { learnerService } from '../../services/learnerService';
import { authService } from '../../services/authService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import Button from '../../components/common/Button';
import PasswordInput from '../../components/auth/PasswordInput';
import { initials } from '../../utils/course';
import { formatDate } from '../../utils/formatDate';

const ROLE_LABELS = { learner: 'Learner', instructor: 'Instructor', super_admin: 'Administrator' };

function Notice({ notice }) {
  if (!notice) return null;
  return (
    <p role="status" className={`text-sm ${notice.type === 'error' ? 'text-red-700' : 'text-emerald-700'}`}>
      {notice.text}
    </p>
  );
}

function ProfileDetails() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState(null);
  const fileRef = useRef(null);

  const save = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setNotice({ type: 'error', text: 'Name cannot be empty.' });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const updated = await learnerService.updateProfile({ full_name: fullName.trim() });
      setUser((prev) => ({ ...prev, ...updated }));
      setNotice({ type: 'success', text: 'Profile saved.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const onAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice({ type: 'error', text: 'Choose an image file (JPG, PNG or WebP).' });
      return;
    }
    setUploading(true);
    setNotice(null);
    try {
      await learnerService.uploadAvatar(file);
      const fresh = await authService.getCurrentUser();
      setUser(fresh);
      setNotice({ type: 'success', text: 'Photo updated.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Card>
      <h2 className="text-base font-semibold text-brown-soft">Personal details</h2>
      <div className="mt-5 flex items-center gap-4">
        {user?.avatar_url ? (
          <img src={user.avatar_url} alt="" className="h-16 w-16 rounded-full object-cover" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-burgundy text-lg font-semibold text-white">
            {initials(user?.full_name)}
          </span>
        )}
        <div>
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
            {uploading ? 'Uploading…' : 'Change photo'}
          </Button>
          <p className="mt-1 text-xs text-brown-muted">JPG, PNG or WebP.</p>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatarChange} />
        </div>
      </div>

      <form onSubmit={save} className="mt-6 space-y-4">
        <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        <Input label="Email" value={user?.email || ''} disabled hint="Contact an administrator to change your email." />
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-brown-muted">Role</p>
            <p className="mt-0.5 font-medium text-brown-soft">{ROLE_LABELS[user?.role] || user?.role}</p>
          </div>
          <div>
            <p className="text-brown-muted">Member since</p>
            <p className="mt-0.5 font-medium text-brown-soft">{formatDate(user?.created_at) || '—'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving} disabled={fullName.trim() === (user?.full_name || '')}>
            Save changes
          </Button>
          <Notice notice={notice} />
        </div>
      </form>
    </Card>
  );
}

function ChangePassword() {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (form.next.length < 8) {
      setNotice({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (form.next !== form.confirm) {
      setNotice({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setSaving(true);
    try {
      await authService.changePassword(form.current, form.next);
      setForm({ current: '', next: '', confirm: '' });
      setNotice({ type: 'success', text: 'Password changed.' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <h2 className="text-base font-semibold text-brown-soft">Password</h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <PasswordInput
          label="Current password"
          value={form.current}
          onChange={update('current')}
          autoComplete="current-password"
        />
        <PasswordInput
          label="New password"
          value={form.next}
          onChange={update('next')}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
        <PasswordInput
          label="Confirm new password"
          value={form.confirm}
          onChange={update('confirm')}
          autoComplete="new-password"
        />
        <div className="flex items-center gap-3">
          <Button type="submit" loading={saving} disabled={!form.current || !form.next}>
            Update password
          </Button>
          <Notice notice={notice} />
        </div>
      </form>
    </Card>
  );
}

export default function Profile() {
  return (
    <PageContainer title="Profile" subtitle="Your account details and password.">
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <ProfileDetails />
        <ChangePassword />
      </div>
    </PageContainer>
  );
}
