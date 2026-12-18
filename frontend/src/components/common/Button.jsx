import React from 'react';
import { Link } from 'react-router-dom';

const VARIANTS = {
  primary: 'bg-burgundy text-white hover:bg-burgundy-hover focus-visible:ring-burgundy/40',
  secondary:
    'bg-white text-brown-soft border border-mocha-border hover:bg-mocha-surface focus-visible:ring-burgundy/30',
  outline: 'border border-burgundy/40 text-burgundy hover:bg-burgundy/5 focus-visible:ring-burgundy/30',
  ghost: 'text-brown-muted hover:bg-mocha-surface hover:text-brown-soft focus-visible:ring-burgundy/30',
  danger: 'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-700/40',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
};

/**
 * Shared button. Pass `to` to render a router Link with the same styling.
 */
export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  to,
  className = '',
  disabled,
  ...props
}) {
  const classes = [
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
    'focus:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    className,
  ].join(' ');

  if (to && (disabled || loading)) {
    // Links can't be disabled, so render an inert element that looks the same.
    return (
      <span className={`${classes} pointer-events-none opacity-50`} aria-disabled="true">
        {children}
      </span>
    );
  }

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...props}>
      {loading && (
        <span
          className="h-4 w-4 rounded-full border-2 border-current border-r-transparent animate-spin"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
