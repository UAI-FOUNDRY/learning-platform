import React, { useCallback, useEffect, useState } from 'react';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Icon from '../../components/common/Icon';
import { Table, TH, TD, TR, SearchInput } from '../../components/admin/Table';

function slugify(value) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

function CategoryDialog({ isOpen, category, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', slug: '', description: '' });
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm({ name: category?.name || '', slug: category?.slug || '', description: category?.description || '' });
      setSlugTouched(Boolean(category));
      setError('');
    }
  }, [isOpen, category]);

  const save = async () => {
    if (!form.name.trim()) return setError('Enter a name.');
    setSaving(true);
    setError('');
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      description: form.description.trim() || null,
    };
    try {
      if (category) await adminService.updateCategory(category.id, payload);
      else await adminService.createCategory(payload);
      onSaved();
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
      title={category ? 'Edit category' : 'New category'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={saving}>
            {category ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Input
          label="Name"
          value={form.name}
          autoFocus
          onChange={(e) => {
            const name = e.target.value;
            setForm((f) => ({ ...f, name, slug: slugTouched ? f.slug : slugify(name) }));
          }}
        />
        <Input
          label="URL slug"
          value={form.slug}
          onChange={(e) => {
            setSlugTouched(true);
            setForm((f) => ({ ...f, slug: e.target.value }));
          }}
          hint="Lowercase letters, numbers and dashes."
        />
        <div>
          <label htmlFor="category-description" className="text-sm font-medium text-brown-soft">
            Description
          </label>
          <textarea
            id="category-description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={3}
            className="mt-1.5 w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
          />
        </div>
        <ErrorMessage message={error} />
      </div>
    </Modal>
  );
}

export default function Categories() {
  const [categories, setCategories] = useState(null);
  const [counts, setCounts] = useState({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [cats, courses] = await Promise.all([
        adminService.getCategories(),
        adminService.getCourses().catch(() => []),
      ]);
      setCategories(cats);
      const map = {};
      courses.forEach((c) => {
        map[c.category_id] = (map[c.category_id] || 0) + 1;
      });
      setCounts(map);
    } catch (err) {
      setError(err.message);
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    try {
      await adminService.deleteCategory(toDelete.id);
      setToDelete(null);
      load();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
  };

  const q = search.trim().toLowerCase();
  const visible = (categories || []).filter((c) => !q || c.name.toLowerCase().includes(q) || c.slug.includes(q));

  return (
    <PageContainer
      title="Categories"
      subtitle="Topics used to organize the catalog."
      actions={
        <Button onClick={() => setDialog({})}>
          <Icon name="plus" className="h-4 w-4" /> New category
        </Button>
      }
    >
      <SearchInput value={search} onChange={setSearch} placeholder="Filter categories" className="mb-4 max-w-md" />
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false} className="mt-4">
        {categories === null ? (
          <Loader />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<Icon name="folder" />}
            title={categories.length ? 'No categories match' : 'No categories yet'}
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Name</TH>
                <TH>Slug</TH>
                <TH align="right">Courses</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <TR key={c.id}>
                  <TD>
                    <p className="font-medium">{c.name}</p>
                    {c.description && <p className="max-w-md truncate text-xs text-brown-muted">{c.description}</p>}
                  </TD>
                  <TD className="font-mono text-xs text-brown-muted">{c.slug}</TD>
                  <TD align="right">{counts[c.id] || 0}</TD>
                  <TD align="right" className="whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setDialog({ category: c })}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setToDelete(c)}
                      disabled={Boolean(counts[c.id])}
                      title={counts[c.id] ? 'Move its courses to another category first' : undefined}
                      className="text-red-700 hover:bg-red-50"
                    >
                      Delete
                    </Button>
                  </TD>
                </TR>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <CategoryDialog
        isOpen={Boolean(dialog)}
        category={dialog?.category}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          load();
        }}
      />
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        title="Delete category?"
        message={`"${toDelete?.name}" will be removed from the catalog filters.`}
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}
