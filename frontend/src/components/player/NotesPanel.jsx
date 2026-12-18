import React, { useEffect, useState } from 'react';
import { learnerService } from '../../services/learnerService';
import Button from '../common/Button';
import ErrorMessage from '../common/ErrorMessage';
import Icon from '../common/Icon';
import { formatClock, formatRelativeTime } from '../../utils/formatDate';

/** Private notes for one lecture, optionally stamped with the video time. */
export default function NotesPanel({ lectureId, getCurrentTime, onSeek }) {
  const [notes, setNotes] = useState([]);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setNotes([]);
    setError('');
    if (!lectureId) return undefined;
    learnerService
      .getNotes({ lecture_id: lectureId })
      .then((list) => !cancelled && setNotes(list))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [lectureId]);

  const add = async (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSaving(true);
    setError('');
    try {
      const time = getCurrentTime?.();
      const note = await learnerService.addNote(
        lectureId,
        draft.trim(),
        Number.isFinite(time) ? Math.floor(time) : null
      );
      setNotes((list) => [note, ...list]);
      setDraft('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    const previous = notes;
    setNotes((list) => list.filter((n) => n.id !== id));
    try {
      await learnerService.deleteNote(id);
    } catch (err) {
      setNotes(previous);
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={add} className="space-y-2">
        <label htmlFor="note-draft" className="sr-only">
          New note
        </label>
        <textarea
          id="note-draft"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={3}
          placeholder="Write a note. If a video is playing, the current time is saved with it."
          className="w-full rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm placeholder:text-cosmic-dark focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={saving} disabled={!draft.trim()}>
            Save note
          </Button>
        </div>
      </form>
      <ErrorMessage message={error} />
      {notes.length === 0 ? (
        <p className="text-sm text-brown-muted">No notes for this lecture yet.</p>
      ) : (
        <ul className="space-y-2">
          {notes.map((note) => (
            <li key={note.id} className="group rounded-lg border border-mocha-border bg-white p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap text-sm text-brown-soft">{note.content}</p>
                <button
                  type="button"
                  onClick={() => remove(note.id)}
                  className="rounded p-1 text-brown-muted opacity-0 hover:text-red-700 focus:opacity-100 group-hover:opacity-100"
                  aria-label="Delete note"
                >
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-1.5 flex items-center gap-2 text-xs text-brown-muted">
                {note.timestamp_seconds != null && (
                  <button
                    type="button"
                    onClick={() => onSeek?.(note.timestamp_seconds)}
                    className="font-medium text-burgundy hover:underline"
                  >
                    {formatClock(note.timestamp_seconds)}
                  </button>
                )}
                <span>{formatRelativeTime(note.created_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
