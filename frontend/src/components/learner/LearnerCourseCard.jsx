import React from 'react';
import { Link } from 'react-router-dom';
import CourseThumbnail from '../course/CourseThumbnail';
import ProgressBar from '../common/ProgressBar';
import { formatRelativeTime } from '../../utils/formatDate';

/** Card for an enrolled course (from learnerService.getMyCourses). */
export default function LearnerCourseCard({ course }) {
  const done = course.isCompleted || course.progressPercent >= 100;
  return (
    <Link
      to={`/learner/player/${course.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-mocha-border bg-white transition-shadow hover:shadow-warm-md focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40 focus-visible:ring-offset-2 focus-visible:ring-offset-mocha-surface"
    >
      <div className="aspect-[16/9] overflow-hidden bg-mocha">
        <CourseThumbnail
          course={course}
          className="transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-medium leading-snug text-brown-soft line-clamp-2">{course.title}</h3>
        {course.instructorName && <p className="mt-1 text-sm text-brown-muted">{course.instructorName}</p>}
        <div className="mt-auto pt-4">
          <ProgressBar value={course.progressPercent} label={`${course.title} progress`} />
          <div className="mt-2 flex justify-between gap-2 text-xs tabular-nums text-brown-muted">
            <span>{done ? 'Completed' : `${course.progressPercent}% complete`}</span>
            {course.totalLectures > 0 && (
              <span>
                {course.completedLectures}/{course.totalLectures} lectures
              </span>
            )}
          </div>
          {course.lastAccessedAt && !done && (
            <p className="mt-1 text-xs text-brown-muted">Last opened {formatRelativeTime(course.lastAccessedAt)}</p>
          )}
        </div>
      </div>
    </Link>
  );
}
