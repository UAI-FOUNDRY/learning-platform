import React from 'react';
import Icon from '../common/Icon';
import { formatDuration } from '../../utils/formatDate';

/** Ordered list of sections with their lectures, quizzes and assignments. */
export default function CurriculumSidebar({ curriculum, current, completedIds, onSelect }) {
  return (
    <nav aria-label="Course content" className="divide-y divide-mocha-border">
      {curriculum.map((section, sIndex) => {
        const lectureIds = section.lectures.map((l) => l.id);
        const done = lectureIds.filter((id) => completedIds.has(id)).length;
        return (
          <div key={section.id} className="py-3">
            <div className="flex items-baseline justify-between gap-2 px-4 pb-2">
              <h3 className="text-sm font-semibold text-brown-soft">
                {sIndex + 1}. {section.title}
              </h3>
              {lectureIds.length > 0 && (
                <span className="shrink-0 text-xs text-brown-muted">
                  {done}/{lectureIds.length}
                </span>
              )}
            </div>
            <ul>
              {section.lectures.map((lecture) => {
                const active = current?.type === 'lecture' && current.id === lecture.id;
                const complete = completedIds.has(lecture.id);
                return (
                  <li key={lecture.id}>
                    <button
                      type="button"
                      onClick={() => onSelect({ type: 'lecture', id: lecture.id })}
                      aria-current={active ? 'true' : undefined}
                      className={`flex w-full items-start gap-3 px-4 py-2 text-left text-sm ${
                        active ? 'bg-burgundy/10 text-burgundy' : 'text-brown-soft hover:bg-mocha-surface'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          complete ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-cosmic-dark'
                        }`}
                      >
                        {complete && <Icon name="check" className="h-3 w-3" strokeWidth={2.5} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug">{lecture.title}</span>
                        {lecture.duration > 0 && (
                          <span className="text-xs text-brown-muted">{formatDuration(lecture.duration)}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
              {section.quizzes.map((quiz) => (
                <li key={quiz.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ type: 'quiz', id: quiz.id })}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${
                      current?.type === 'quiz' && current.id === quiz.id
                        ? 'bg-burgundy/10 text-burgundy'
                        : 'text-brown-soft hover:bg-mocha-surface'
                    }`}
                  >
                    <Icon name="checkCircle" className="h-4 w-4 shrink-0 text-brown-muted" />
                    <span className="flex-1">Quiz: {quiz.title}</span>
                  </button>
                </li>
              ))}
              {section.assignments.map((assignment) => (
                <li key={assignment.id}>
                  <button
                    type="button"
                    onClick={() => onSelect({ type: 'assignment', id: assignment.id })}
                    className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${
                      current?.type === 'assignment' && current.id === assignment.id
                        ? 'bg-burgundy/10 text-burgundy'
                        : 'text-brown-soft hover:bg-mocha-surface'
                    }`}
                  >
                    <Icon name="file" className="h-4 w-4 shrink-0 text-brown-muted" />
                    <span className="flex-1">Assignment: {assignment.title}</span>
                  </button>
                </li>
              ))}
              {section.lectures.length + section.quizzes.length + section.assignments.length === 0 && (
                <li className="px-4 py-2 text-xs text-brown-muted">No content in this section yet.</li>
              )}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
