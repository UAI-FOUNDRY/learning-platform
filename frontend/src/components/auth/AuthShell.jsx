import React from 'react';

/**
 * Centered card used by every sign-in / sign-up / password page.
 */
export default function AuthShell({ title, subtitle, children, footer, width = 'max-w-md' }) {
  return (
    <div className="px-4 py-12 sm:py-16">
      <div className={`mx-auto w-full ${width}`}>
        <div className="rounded-2xl border border-mocha-border bg-mocha-card px-6 py-8 shadow-warm-md sm:px-8">
          <div className="mb-6">
            <h1 className="font-serif text-2xl font-semibold text-brown-soft sm:text-[1.75rem]">{title}</h1>
            {subtitle && <p className="mt-2 text-sm leading-6 text-brown-muted">{subtitle}</p>}
          </div>
          {children}
        </div>
        {footer && <div className="mt-6 text-center text-sm text-brown-muted">{footer}</div>}
      </div>
    </div>
  );
}

export function AuthAlert({ tone = 'error', children }) {
  if (!children) return null;
  const styles =
    tone === 'success'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : tone === 'info'
        ? 'border-mocha-border bg-mocha-surface text-brown-soft'
        : 'border-red-200 bg-red-50 text-red-800';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`mb-5 rounded-lg border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  );
}
