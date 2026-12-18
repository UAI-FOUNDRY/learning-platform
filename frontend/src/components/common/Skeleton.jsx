import React from 'react';

/**
 * Placeholder block shown while content loads. Size and shape come from `className`
 * so a skeleton can mirror the layout it stands in for and nothing jumps when data arrives.
 */
export default function Skeleton({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-mocha/70 motion-reduce:animate-none ${className}`}
      aria-hidden="true"
    />
  );
}
