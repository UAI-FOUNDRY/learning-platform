import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-mocha px-4 text-center">
      <p className="font-serif text-6xl font-semibold text-burgundy">404</p>
      <h1 className="mt-4 text-xl font-semibold text-brown-soft">We couldn't find that page</h1>
      <p className="mt-2 max-w-sm text-sm text-brown-muted">The link may be broken, or the page may have moved.</p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="btn-primary">
          Go home
        </Link>
        <Link to="/courses" className="btn-secondary">
          Browse courses
        </Link>
      </div>
    </div>
  );
}
