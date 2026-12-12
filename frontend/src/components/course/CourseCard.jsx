import React from 'react';
import { Link } from 'react-router-dom';
import CourseThumbnail from './CourseThumbnail';
import { levelLabel } from '../../utils/constants';
import { useCatalogBase } from '../../hooks/useCatalogBase';

/** Catalog card for a normalized course (see utils/course.js). */
export default function CourseCard({ course }) {
  const { base } = useCatalogBase();
  if (!course) return null;
  return (
    <Link
      to={`${base}/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-mocha-border bg-white transition-shadow hover:shadow-warm-md focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40"
    >
      <div className="aspect-[16/9] overflow-hidden bg-mocha">
        <CourseThumbnail course={course} className="transition-transform duration-300 group-hover:scale-[1.02]" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        {course.categoryName && <p className="text-xs font-medium text-burgundy">{course.categoryName}</p>}
        <h3 className="mt-1 font-semibold leading-snug text-brown-soft line-clamp-2 group-hover:text-burgundy">
          {course.title}
        </h3>
        {course.subtitle && <p className="mt-1.5 text-sm text-brown-muted line-clamp-2">{course.subtitle}</p>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-brown-muted">
          <span className="truncate">{course.instructorName}</span>
          {course.level && (
            <span className="shrink-0 rounded-full bg-mocha-surface px-2 py-0.5">{levelLabel(course.level)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
