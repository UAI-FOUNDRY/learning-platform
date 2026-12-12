import React from 'react';

export default function ProgressBar({ value = 0, className = '', tone = 'brand', label }) {
  const pct = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const color = tone === 'success' || pct >= 100 ? 'bg-emerald-600' : 'bg-burgundy';
  return (
    <div
      className={`h-1.5 w-full rounded-full bg-mocha overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={`h-full rounded-full ${color} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
    </div>
  );
}
