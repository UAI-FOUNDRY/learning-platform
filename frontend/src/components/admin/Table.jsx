import React from 'react';

/** Simple consistent table wrapper for admin lists. */
export function Table({ children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">{children}</table>
    </div>
  );
}

export function TH({ children, align = 'left', className = '' }) {
  return (
    <th
      className={`whitespace-nowrap px-4 py-2.5 text-xs font-medium text-brown-muted ${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
    >
      {children}
    </th>
  );
}

export function TD({ children, align = 'left', className = '' }) {
  return (
    <td className={`px-4 py-3 align-middle text-brown-soft ${align === 'right' ? 'text-right' : ''} ${className}`}>
      {children}
    </td>
  );
}

export function TR({ children, className = '' }) {
  return <tr className={`border-t border-mocha-border/70 ${className}`}>{children}</tr>;
}

export function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-mocha-border px-4 py-3 text-sm">
      <span className="text-brown-muted">
        Page {page} of {totalPages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="rounded-md border border-mocha-border bg-white px-3 py-1.5 text-brown-soft hover:bg-mocha-surface disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className="rounded-md border border-mocha-border bg-white px-3 py-1.5 text-brown-soft hover:bg-mocha-surface disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export const selectClass =
  'rounded-lg border border-mocha-border bg-white px-3 py-2 text-sm text-brown-soft focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20';

export function SearchInput({ value, onChange, placeholder = 'Search', className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <svg
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <path strokeLinecap="round" d="m21 21-5.2-5.2M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-lg border border-mocha-border bg-white py-2 pl-9 pr-3 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
      />
    </div>
  );
}
