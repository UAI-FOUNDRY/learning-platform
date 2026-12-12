import React, { useEffect, useRef, useState } from 'react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import Input from '../common/Input';
import ErrorMessage from '../common/ErrorMessage';
import { instructorService } from '../../services/instructorService';
import { parseDate } from '../../utils/formatDate';

function useDialogForm(isOpen, initial) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (isOpen) {
      setForm(initial);
      setError('');
      setSaving(false);
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  return { form, setForm, set, error, setError, saving, setSaving };
}

async function submitWith(state, action, onDone) {
  state.setSaving(true);
  state.setError('');
  try {
    await action();
    onDone();
  } catch (err) {
    state.setError(err.message);
    state.setSaving(false);
  }
}

export function SectionDialog({ isOpen, onClose, onSaved, courseId, section }) {
  const state = useDialogForm(isOpen, { title: section?.title || '' });
  const save = () => {
    if (!state.form.title.trim()) return state.setError('Give the section a title.');
    return submitWith(
      state,
      () =>
        section
          ? instructorService.updateSection(section.id, { title: state.form.title.trim() })
          : instructorService.createSection(courseId, { title: state.form.title.trim() }),
      onSaved
    );
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={section ? 'Rename section' : 'New section'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={state.saving}>
            {section ? 'Save' : 'Add section'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-3"
      >
        <Input
          label="Section title"
          value={state.form.title}
          onChange={state.set('title')}
          autoFocus
          placeholder="e.g. Getting started"
        />
        <ErrorMessage message={state.error} />
      </form>
    </Modal>
  );
}

export function LectureDialog({ isOpen, onClose, onSaved, sectionId, lecture }) {
  const isUploaded = lecture?.content_url && lecture.content_url.includes('/files/');
  const state = useDialogForm(isOpen, {
    title: lecture?.title || '',
    content_url: isUploaded ? '' : lecture?.content_url || '',
    minutes: lecture?.duration ? String(Math.round(lecture.duration / 60)) : '',
    is_preview: Boolean(lecture?.is_preview),
  });
  const [file, setFile] = useState(null);
  const [progressText, setProgressText] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setFile(null);
      setProgressText('');
    }
  }, [isOpen]);

  const save = () => {
    const { title, content_url, minutes, is_preview } = state.form;
    if (!title.trim()) return state.setError('Give the lecture a title.');
    if (content_url && !/^https?:\/\//i.test(content_url.trim()))
      return state.setError('The link must start with http:// or https://');
    const payload = {
      title: title.trim(),
      duration: minutes ? Math.max(0, Math.round(Number(minutes) * 60)) : 0,
      is_preview,
    };
    // Only send content_url when typed, so an uploaded video isn't cleared by an empty field.
    if (content_url.trim()) payload.content_url = content_url.trim();
    else if (!file && !isUploaded && lecture?.content_url) payload.content_url = '';
    return submitWith(
      state,
      async () => {
        const saved = lecture
          ? await instructorService.updateLecture(lecture.id, payload)
          : await instructorService.createLecture(sectionId, payload);
        if (file) {
          setProgressText(`Uploading ${file.name}…`);
          await instructorService.uploadLectureVideo(saved.id, file);
        }
      },
      onSaved
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={state.saving ? undefined : onClose}
      title={lecture ? 'Edit lecture' : 'New lecture'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={state.saving}>
            Cancel
          </Button>
          <Button onClick={save} loading={state.saving}>
            {lecture ? 'Save lecture' : 'Add lecture'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-4"
      >
        <Input label="Title" value={state.form.title} onChange={state.set('title')} autoFocus />

        <div className="rounded-lg border border-mocha-border p-4">
          <p className="text-sm font-medium text-brown-soft">Content</p>
          {isUploaded && !file && (
            <p className="mt-1 text-xs text-emerald-700">A video is uploaded. Choose a new file to replace it.</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={state.saving}>
              {file ? 'Change video' : 'Upload video'}
            </Button>
            <span className="text-xs text-brown-muted">{file ? file.name : 'MP4, WebM, MOV or M4V'}</span>
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                if (e.target.files?.[0]) state.setForm((f) => ({ ...f, content_url: '' }));
              }}
            />
          </div>
          <p className="my-3 text-center text-xs text-brown-muted">or</p>
          <Input
            label="Link"
            value={state.form.content_url}
            onChange={state.set('content_url')}
            placeholder="https://youtube.com/watch?v=…, a Vimeo link, a PDF…"
            disabled={Boolean(file)}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Input
            label="Length (minutes)"
            type="number"
            min="0"
            step="1"
            value={state.form.minutes}
            onChange={state.set('minutes')}
          />
          <label className="mt-7 flex items-center gap-2 text-sm text-brown-soft">
            <input
              type="checkbox"
              checked={state.form.is_preview}
              onChange={state.set('is_preview')}
              className="h-4 w-4 rounded border-mocha-border text-burgundy focus:ring-burgundy/30"
            />
            Free preview
          </label>
        </div>
        {progressText && <p className="text-sm text-brown-muted">{progressText}</p>}
        <ErrorMessage message={state.error} />
      </form>
    </Modal>
  );
}

export function QuizDialog({ isOpen, onClose, onSaved, sectionId, quiz }) {
  const state = useDialogForm(isOpen, { title: quiz?.title || '', passing_score: String(quiz?.passing_score ?? 70) });
  const save = () => {
    const score = Number(state.form.passing_score);
    if (!state.form.title.trim()) return state.setError('Give the quiz a title.');
    if (!Number.isFinite(score) || score < 0 || score > 100)
      return state.setError('Pass mark must be between 0 and 100.');
    const payload = { title: state.form.title.trim(), passing_score: Math.round(score) };
    let created = null;
    return submitWith(
      state,
      async () => {
        created = quiz
          ? await instructorService.updateQuiz(quiz.id, payload)
          : await instructorService.createQuiz(sectionId, payload);
      },
      () => onSaved(created)
    );
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={quiz ? 'Quiz settings' : 'New quiz'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={state.saving}>
            {quiz ? 'Save' : 'Create and add questions'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-4"
      >
        <Input label="Title" value={state.form.title} onChange={state.set('title')} autoFocus />
        <Input
          label="Pass mark (%)"
          type="number"
          min="0"
          max="100"
          value={state.form.passing_score}
          onChange={state.set('passing_score')}
        />
        <ErrorMessage message={state.error} />
      </form>
    </Modal>
  );
}

function toLocalInput(value) {
  if (!value) return '';
  const d = parseDate(value);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function AssignmentDialog({ isOpen, onClose, onSaved, sectionId, assignment }) {
  const state = useDialogForm(isOpen, {
    title: assignment?.title || '',
    instructions: assignment?.instructions || '',
    deadline: toLocalInput(assignment?.deadline),
  });
  const save = () => {
    if (!state.form.title.trim()) return state.setError('Give the assignment a title.');
    const payload = {
      title: state.form.title.trim(),
      instructions: state.form.instructions.trim() || null,
      // datetime-local is in the user's timezone; send an absolute time.
      deadline: state.form.deadline ? new Date(state.form.deadline).toISOString() : null,
    };
    return submitWith(
      state,
      () =>
        assignment
          ? instructorService.updateAssignment(assignment.id, payload)
          : instructorService.createAssignment(sectionId, payload),
      onSaved
    );
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={assignment ? 'Edit assignment' : 'New assignment'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={state.saving}>
            {assignment ? 'Save' : 'Add assignment'}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="space-y-4"
      >
        <Input label="Title" value={state.form.title} onChange={state.set('title')} autoFocus />
        <div>
          <label htmlFor="assignment-instructions" className="text-sm font-medium text-brown-soft">
            Instructions
          </label>
          <textarea
            id="assignment-instructions"
            value={state.form.instructions}
            onChange={state.set('instructions')}
            rows={6}
            placeholder="What should learners build or write, and how will it be graded?"
            className="mt-1.5 w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
          />
        </div>
        <Input
          label="Deadline (optional)"
          type="datetime-local"
          value={state.form.deadline}
          onChange={state.set('deadline')}
        />
        <ErrorMessage message={state.error} />
      </form>
    </Modal>
  );
}
