import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { instructorService } from '../../services/instructorService';
import CourseWorkspaceHeader from '../../components/instructor/CourseWorkspaceHeader';
import {
  AssignmentDialog,
  LectureDialog,
  QuizDialog,
  SectionDialog,
} from '../../components/instructor/CurriculumDialogs';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Icon from '../../components/common/Icon';
import { formatDate, formatDuration } from '../../utils/formatDate';

function IconButton({ icon, label, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded-md p-1.5 text-brown-muted hover:bg-mocha-surface hover:text-brown-soft disabled:opacity-30 disabled:hover:bg-transparent"
    >
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}

function ItemRow({ icon, title, meta, badges, actions }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <Icon name={icon} className="h-4 w-4 shrink-0 text-brown-muted" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-brown-soft">{title}</p>
        {meta && <p className="text-xs text-brown-muted">{meta}</p>}
      </div>
      {badges}
      <div className="flex shrink-0 items-center">{actions}</div>
    </li>
  );
}

export default function Curriculum() {
  const { id: courseId } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [sections, setSections] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { kind, sectionId?, item? }
  const [toDelete, setToDelete] = useState(null); // { kind, item }
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [c, curriculum] = await Promise.all([
        instructorService.getCourse(courseId),
        instructorService.getCurriculum(courseId),
      ]);
      setCourse(c);
      setSections(curriculum);
    } catch (err) {
      setError(err.message);
      setSections((s) => s || []);
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  const closeAndReload = () => {
    setDialog(null);
    load();
  };

  const move = async (list, index, direction, update) => {
    const other = index + direction;
    if (other < 0 || other >= list.length) return;
    setBusy(true);
    setError('');
    try {
      // Swap positions; use the list position so items with equal order_index still move.
      await Promise.all([
        update(list[index].id, { order_index: other }),
        update(list[other].id, { order_index: index }),
      ]);
      await Promise.all(
        list.map((item, i) =>
          i !== index && i !== other && item.order_index !== i ? update(item.id, { order_index: i }) : null
        )
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    const { kind, item } = toDelete;
    setDeleting(true);
    try {
      if (kind === 'section') await instructorService.deleteSection(item.id);
      if (kind === 'lecture') await instructorService.deleteLecture(item.id);
      if (kind === 'quiz') await instructorService.deleteQuiz(item.id);
      if (kind === 'assignment') await instructorService.deleteAssignment(item.id);
      setToDelete(null);
      await load();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const submitForReview = async () => {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      await instructorService.submitForReview(courseId);
      await load();
      setNotice('Sent for review. An administrator will check it before it appears in the catalog.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (sections === null) return <Loader fullPage />;

  const editable = course && (course.status === 'draft' || course.status === 'changes_requested');
  const lectureCount = sections.reduce((n, s) => n + s.lectures.length, 0);

  return (
    <div>
      {course && (
        <CourseWorkspaceHeader
          course={course}
          actions={
            editable && (
              <Button onClick={() => setDialog({ kind: 'section' })}>
                <Icon name="plus" className="h-4 w-4" /> Add section
              </Button>
            )
          }
        />
      )}

      <div className="mb-4 space-y-3">
        <ErrorMessage message={error} onRetry={load} />
        {course && !editable && (
          <p className="rounded-lg bg-mocha-surface px-4 py-3 text-sm text-brown-muted">
            {course.status === 'published' ? (
              <>
                This course is live, so the curriculum is read-only.{' '}
                <Link to={`/instructor/courses/${courseId}/edit`} className="font-medium text-burgundy hover:underline">
                  Reopen it
                </Link>{' '}
                to make changes.
              </>
            ) : course.status === 'pending_review' ? (
              'The curriculum is locked while the course is being reviewed.'
            ) : (
              'This course can no longer be edited.'
            )}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </p>
        )}
        {editable && (
          <div className="flex flex-col gap-3 rounded-lg border border-mocha-border bg-white px-4 py-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-brown-muted">
              {lectureCount === 0 ? (
                <>
                  <span className="font-medium text-brown-soft">Not submitted yet.</span> Add at least one section with
                  a lecture, then send the course for review. Learners can't see it until an administrator approves it.
                </>
              ) : course.status === 'changes_requested' ? (
                <>
                  <span className="font-medium text-brown-soft">Changes requested.</span> When you've made them, send
                  the course back for review.
                </>
              ) : (
                <>
                  <span className="font-medium text-brown-soft">Not submitted yet.</span> Learners can't see this course
                  until you send it for review and an administrator approves it.
                </>
              )}
            </p>
            <Button onClick={submitForReview} loading={submitting} disabled={lectureCount === 0 || busy}>
              {course.status === 'changes_requested' ? 'Resubmit for review' : 'Submit for review'}
            </Button>
          </div>
        )}
      </div>

      {sections.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Icon name="list" />}
            title="No sections yet"
            description="Sections group your lectures, quizzes and assignments. Most courses start with an introduction."
            action={editable && <Button onClick={() => setDialog({ kind: 'section' })}>Add the first section</Button>}
          />
        </Card>
      ) : (
        <ol className="space-y-4">
          {sections.map((section, sIndex) => (
            <li key={section.id}>
              <Card padded={false}>
                <div className="flex items-center gap-2 border-b border-mocha-border px-4 py-3">
                  <h2 className="flex-1 font-medium text-brown-soft">
                    <span className="text-brown-muted">Section {sIndex + 1}:</span> {section.title}
                  </h2>
                  {editable && (
                    <>
                      <IconButton
                        icon="arrowUp"
                        label="Move section up"
                        disabled={busy || sIndex === 0}
                        onClick={() => move(sections, sIndex, -1, instructorService.updateSection)}
                      />
                      <IconButton
                        icon="arrowDown"
                        label="Move section down"
                        disabled={busy || sIndex === sections.length - 1}
                        onClick={() => move(sections, sIndex, 1, instructorService.updateSection)}
                      />
                      <IconButton
                        icon="edit"
                        label="Rename section"
                        onClick={() => setDialog({ kind: 'section', item: section })}
                      />
                      <IconButton
                        icon="trash"
                        label="Delete section"
                        onClick={() => setToDelete({ kind: 'section', item: section })}
                      />
                    </>
                  )}
                </div>

                <ul className="divide-y divide-mocha-border/70">
                  {section.lectures.map((lecture, lIndex) => (
                    <ItemRow
                      key={lecture.id}
                      icon="video"
                      title={lecture.title}
                      meta={[
                        formatDuration(lecture.duration),
                        lecture.content_url
                          ? lecture.content_url.includes('/files/')
                            ? 'Uploaded video'
                            : 'Link'
                          : 'No content yet',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      badges={lecture.is_preview && <Badge tone="brand">Preview</Badge>}
                      actions={
                        editable && (
                          <>
                            <IconButton
                              icon="arrowUp"
                              label="Move lecture up"
                              disabled={busy || lIndex === 0}
                              onClick={() => move(section.lectures, lIndex, -1, instructorService.updateLecture)}
                            />
                            <IconButton
                              icon="arrowDown"
                              label="Move lecture down"
                              disabled={busy || lIndex === section.lectures.length - 1}
                              onClick={() => move(section.lectures, lIndex, 1, instructorService.updateLecture)}
                            />
                            <IconButton
                              icon="edit"
                              label="Edit lecture"
                              onClick={() => setDialog({ kind: 'lecture', sectionId: section.id, item: lecture })}
                            />
                            <IconButton
                              icon="trash"
                              label="Delete lecture"
                              onClick={() => setToDelete({ kind: 'lecture', item: lecture })}
                            />
                          </>
                        )
                      }
                    />
                  ))}
                  {section.quizzes.map((quiz) => (
                    <ItemRow
                      key={quiz.id}
                      icon="checkCircle"
                      title={quiz.title}
                      meta={`Quiz · ${quiz.question_count ?? 0} question${quiz.question_count === 1 ? '' : 's'} · pass mark ${quiz.passing_score}%`}
                      badges={!quiz.question_count && <Badge tone="warning">No questions</Badge>}
                      actions={
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            to={`/instructor/courses/${courseId}/quiz-builder?quiz=${quiz.id}`}
                          >
                            {editable ? 'Questions' : 'View'}
                          </Button>
                          {editable && (
                            <IconButton
                              icon="trash"
                              label="Delete quiz"
                              onClick={() => setToDelete({ kind: 'quiz', item: quiz })}
                            />
                          )}
                        </>
                      }
                    />
                  ))}
                  {section.assignments.map((assignment) => (
                    <ItemRow
                      key={assignment.id}
                      icon="file"
                      title={assignment.title}
                      meta={`Assignment · ${assignment.deadline ? `due ${formatDate(assignment.deadline)}` : 'no deadline'}`}
                      actions={
                        editable && (
                          <>
                            <IconButton
                              icon="edit"
                              label="Edit assignment"
                              onClick={() => setDialog({ kind: 'assignment', sectionId: section.id, item: assignment })}
                            />
                            <IconButton
                              icon="trash"
                              label="Delete assignment"
                              onClick={() => setToDelete({ kind: 'assignment', item: assignment })}
                            />
                          </>
                        )
                      }
                    />
                  ))}
                  {section.lectures.length + section.quizzes.length + section.assignments.length === 0 && (
                    <li className="px-4 py-4 text-sm text-brown-muted">This section is empty.</li>
                  )}
                </ul>

                {editable && (
                  <div className="flex flex-wrap gap-2 border-t border-mocha-border px-4 py-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'lecture', sectionId: section.id })}
                    >
                      <Icon name="plus" className="h-4 w-4" /> Lecture
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'quiz', sectionId: section.id })}
                    >
                      <Icon name="plus" className="h-4 w-4" /> Quiz
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDialog({ kind: 'assignment', sectionId: section.id })}
                    >
                      <Icon name="plus" className="h-4 w-4" /> Assignment
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ol>
      )}

      <SectionDialog
        isOpen={dialog?.kind === 'section'}
        onClose={() => setDialog(null)}
        onSaved={closeAndReload}
        courseId={courseId}
        section={dialog?.item}
      />
      <LectureDialog
        isOpen={dialog?.kind === 'lecture'}
        onClose={() => setDialog(null)}
        onSaved={closeAndReload}
        sectionId={dialog?.sectionId}
        lecture={dialog?.item}
      />
      <QuizDialog
        isOpen={dialog?.kind === 'quiz'}
        onClose={() => setDialog(null)}
        sectionId={dialog?.sectionId}
        quiz={dialog?.item}
        onSaved={(quiz) =>
          quiz && !dialog?.item
            ? navigate(`/instructor/courses/${courseId}/quiz-builder?quiz=${quiz.id}`)
            : closeAndReload()
        }
      />
      <AssignmentDialog
        isOpen={dialog?.kind === 'assignment'}
        onClose={() => setDialog(null)}
        onSaved={closeAndReload}
        sectionId={dialog?.sectionId}
        assignment={dialog?.item}
      />

      <ConfirmDialog
        isOpen={Boolean(toDelete)}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title={`Delete this ${toDelete?.kind}?`}
        message={
          toDelete?.kind === 'section'
            ? `"${toDelete?.item.title}" and everything in it will be deleted.`
            : `"${toDelete?.item.title}" will be deleted. This can't be undone.`
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
