import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import StatusBadge from './StatusBadge';

/** Title, status and tabs shared by the course details and curriculum screens. */
export default function CourseWorkspaceHeader({ course, actions }) {
  const tab = ({ isActive }) =>
    `-mb-px border-b-2 px-4 pb-2.5 text-sm ${
      isActive
        ? 'border-burgundy font-medium text-burgundy'
        : 'border-transparent text-brown-muted hover:text-brown-soft'
    }`;
  return (
    <div className="mb-6">
      <Link to="/instructor/courses" className="text-sm text-brown-muted hover:text-burgundy">
        ← My courses
      </Link>
      <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <h1 className="truncate text-2xl font-semibold text-brown-soft">{course?.title || 'Course'}</h1>
          {course && <StatusBadge status={course.status} />}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      <nav className="mt-5 flex gap-1 border-b border-mocha-border" aria-label="Course sections">
        <NavLink to={`/instructor/courses/${course?.id}/edit`} className={tab}>
          Details
        </NavLink>
        <NavLink to={`/instructor/courses/${course?.id}/curriculum`} className={tab}>
          Curriculum
        </NavLink>
        <Link
          to={`/courses/${course?.id}`}
          className={tab({ isActive: false })}
          target="_blank"
          rel="noopener noreferrer"
        >
          Preview ↗
        </Link>
      </nav>
    </div>
  );
}
