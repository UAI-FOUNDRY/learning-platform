import React, { useState } from 'react';
import Icon from '../common/Icon';

/** Edits a list of short strings (learning objectives, prerequisites). */
export default function ListEditor({ label, items, onChange, placeholder, hint, disabled }) {
  const [draft, setDraft] = useState('');

  const add = () => {
    const value = draft.trim();
    if (!value || items.includes(value)) return;
    onChange([...items, value]);
    setDraft('');
  };

  return (
    <div>
      <p className="text-sm font-medium text-brown-soft">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-brown-muted">{hint}</p>}
      {items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {items.map((item, i) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm"
            >
              <span className="flex-1 text-brown-soft">{item}</span>
              {!disabled && (
                <button
                  type="button"
                  onClick={() => onChange(items.filter((_, idx) => idx !== i))}
                  className="rounded p-0.5 text-brown-muted hover:text-red-700"
                  aria-label={`Remove ${item}`}
                >
                  <Icon name="close" className="h-4 w-4" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="mt-2 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
            placeholder={placeholder}
            aria-label={label}
            className="flex-1 rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
          />
          <button
            type="button"
            onClick={add}
            disabled={!draft.trim()}
            className="rounded-lg border border-mocha-border bg-white px-3 text-sm font-medium text-brown-soft hover:bg-mocha-surface disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}
    </div>
  );
}
