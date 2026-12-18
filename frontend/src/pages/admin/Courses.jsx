import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminService } from '../../services/adminService';
import PageContainer from '../../components/layout/PageContainer';
import StatusBadge from '../../components/instructor/StatusBadge';
import Card from '../../components/common/Card';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import { Table, TH, TD, TR, SearchInput, selectClass } from '../../components/admin/Table';
import { COURSE_STATUS_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/formatDate';
import { useDebounce } from '../../hooks/useDebounce';

export default function Courses() {
  const [courses, setCourses] = useState(null);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 350);
  const [error, setError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const apiStatus = status === '' || status === 'all' ? undefined : status;
      setCourses(await adminService.getCourses({ status: apiStatus, search: debounced.trim() || undefined }));
    } catch (err) {
      setError(err.message);
      setCourses([]);
    }
  }, [status, debounced]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await adminService.deleteCourse(toDelete.id);
      setCourses((list) => list.filter((c) => c.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  // Drafts are the instructor's work in progress; they only show up when asked for.
  const rows = useMemo(() => (courses || []).filter((c) => status !== '' || c.status !== 'draft'), [courses, status]);
  const hiddenDrafts = status === '' ? (courses || []).filter((c) => c.status === 'draft').length : 0;

  return (
    <PageContainer
      title="Courses"
      subtitle="Courses that have been submitted for review or published. Drafts stay with the instructor until they submit."
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Search title or description" className="flex-1" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className={selectClass}>
          <option value="">Submitted and published</option>
          <option value="all">All, including drafts</option>
          {Object.entries(COURSE_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <ErrorMessage message={error} onRetry={load} />
      <Card padded={false} className="mt-4">
        {courses === null ? (
          <Loader />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No courses found"
            description={
              hiddenDrafts > 0
                ? `${hiddenDrafts} draft ${hiddenDrafts === 1 ? 'course is' : 'courses are'} hidden because ${hiddenDrafts === 1 ? 'it has' : 'they have'} not been submitted yet.`
                : undefined
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <TH>Course</TH>
                <TH>Instructor</TH>
                <TH>Category</TH>
                <TH>Status</TH>
                <TH>Updated</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <TR key={c.id}>
                  <TD className="max-w-xs">
                    <Link to={`/admin/review/${c.id}`} className="font-medium hover:text-burgundy">
                      {c.title}
                    </Link>
                  </TD>
                  <TD>{c.instructorName || '—'}</TD>
                  <TD>{c.categoryName || '—'}</TD>
                  <TD>
                    <StatusBadge status={c.status} />
                  </TD>
                  <TD className="whitespace-nowrap text-brown-muted">{formatDate(c.updated_at || c.created_at)}</TD>
                  <TD align="right" className="whitespace-nowrap">
                    <Button size="sm" variant="ghost" to={`/admin/review/${c.id}`}>
                      Open
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setToDelete(c)}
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
      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete course?"
        message={`"${toDelete?.title}" will be permanently deleted. Courses with enrolled learners can't be deleted.`}
        confirmLabel="Delete"
      />
    </PageContainer>
  );
}
