import React, { useContext } from 'react';
import { ShellContext } from './ShellContext';

export default function PageContainer({ title, subtitle, actions, className = '', children }) {
  const inShell = useContext(ShellContext);

  const header = title ? (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1
          className={
            inShell
              ? 'text-2xl font-semibold text-brown-soft'
              : 'font-serif text-3xl font-semibold text-brown-soft sm:text-4xl'
          }
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`mt-1.5 max-w-2xl text-brown-muted ${inShell ? 'text-sm' : 'text-base'}`}>{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  ) : null;

  if (inShell) {
    return (
      <div className={`w-full ${className}`}>
        {header}
        {children}
      </div>
    );
  }

  return (
    <div className={`mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 ${className}`}>
      {header}
      {children}
    </div>
  );
}
