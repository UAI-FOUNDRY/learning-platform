import React, { useId, useState } from 'react';

export default function PasswordInput({ label = 'Password', id, hint, error, labelAction, ...props }) {
  const autoId = useId();
  const inputId = id || autoId;
  const [visible, setVisible] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={inputId} className="text-sm font-medium text-brown-soft">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <input
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-lg border bg-white py-2.5 pl-3 pr-16 text-sm text-brown-soft placeholder:text-cosmic-dark focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20 disabled:opacity-60 ${
            error ? 'border-red-400' : 'border-mocha-border'
          }`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 px-3 text-xs font-medium text-brown-muted hover:text-burgundy"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error ? (
        <span className="text-xs text-red-700">{error}</span>
      ) : hint ? (
        <span className="text-xs text-brown-muted">{hint}</span>
      ) : null}
    </div>
  );
}
