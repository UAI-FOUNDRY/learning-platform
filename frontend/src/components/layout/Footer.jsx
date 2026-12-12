import React from 'react';
import { Link } from 'react-router-dom';

const COLUMNS = [
  {
    title: 'Learn',
    links: [
      { to: '/courses', label: 'Browse courses' },
      { to: '/register', label: 'Create an account' },
      { to: '/login', label: 'Sign in' },
    ],
  },
  {
    title: 'Teach',
    links: [
      { to: '/register?role=instructor', label: 'Become an instructor' },
      { to: '/instructor/login', label: 'Instructor sign in' },
    ],
  },
  {
    title: 'LearnSpace',
    links: [
      { to: '/about', label: 'About' },
      { to: '/contact', label: 'Contact' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-mocha-border bg-mocha-card">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.5fr_repeat(3,1fr)] lg:px-8">
        <div>
          <p className="font-serif text-lg font-semibold text-brown-soft">LearnSpace</p>
          <p className="mt-2 max-w-xs text-sm text-brown-muted">Courses, practice and certificates in one place.</p>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <p className="text-sm font-semibold text-brown-soft">{column.title}</p>
            <ul className="mt-3 space-y-2">
              {column.links.map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-sm text-brown-muted hover:text-burgundy">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-mocha-border">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-brown-muted sm:px-6 lg:px-8">
          © {new Date().getFullYear()} LearnSpace
        </p>
      </div>
    </footer>
  );
}
