import React, { useId } from 'react';

export default function Input({ label, error, hint, className = '', id, ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-brown-soft">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full px-3 py-2 rounded-lg border bg-white text-brown-soft placeholder:text-cosmic-dark text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-burgundy/20 focus:border-burgundy disabled:opacity-60 ${
          error ? 'border-red-400' : 'border-mocha-border'
        } ${className}`}
        {...props}
      />
      {error ? (
        <span className="text-xs text-red-700">{error}</span>
      ) : hint ? (
        <span className="text-xs text-brown-muted">{hint}</span>
      ) : null}
    </div>
  );
}
