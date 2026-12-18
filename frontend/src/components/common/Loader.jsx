import React from 'react';

export default function Loader({ size = 'medium', label = 'Loading', fullPage = false }) {
  const sizeClasses =
    size === 'large' ? 'h-9 w-9 border-[3px]' : size === 'small' ? 'h-4 w-4 border-2' : 'h-7 w-7 border-2';
  const spinner = (
    <div className="flex items-center justify-center gap-3 p-4 text-sm text-brown-muted" role="status">
      <span
        className={`animate-spin rounded-full border-burgundy border-r-transparent ${sizeClasses}`}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
  if (fullPage) {
    return <div className="min-h-[50vh] flex items-center justify-center">{spinner}</div>;
  }
  return spinner;
}
