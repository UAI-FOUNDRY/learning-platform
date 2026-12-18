/**
 * Parses dates from the API. The backend sends UTC timestamps without a "Z"
 * (e.g. "2026-12-12T18:05:43"), which browsers would otherwise read as local time.
 * Plain dates ("2026-12-12") are calendar days, so they are read as local dates.
 */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    const dateOnly = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnly) return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    if (/^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(value)) return new Date(`${value}Z`);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function timeOf(value) {
  return parseDate(value)?.getTime() || 0;
}

export function formatDate(value, options = { year: 'numeric', month: 'short', day: 'numeric' }) {
  const date = parseDate(value);
  return date ? date.toLocaleDateString(undefined, options) : '';
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return '';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "just now", "5 min ago", "3 days ago", or a date for anything older than a month. */
export function formatRelativeTime(value) {
  const date = parseDate(value);
  if (!date) return '';
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(value);
}

/** Seconds -> "4:05" or "1:02:03". */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Seconds -> "12 min" / "1 hr 5 min". */
export function formatDuration(totalSeconds) {
  const minutes = Math.round((Number(totalSeconds) || 0) / 60);
  if (minutes < 1) return '';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}

/** Days until a deadline (negative when overdue). */
export function daysUntil(value) {
  const date = parseDate(value);
  if (!date) return null;
  const ms = date.getTime() - Date.now();
  return Math.ceil(ms / 86400000);
}
