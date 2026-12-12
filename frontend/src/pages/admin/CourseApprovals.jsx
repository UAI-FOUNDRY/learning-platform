
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageContainer from '../../components/layout/PageContainer';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import { courseService } from '../../services/courseService';

function getCategoryName(category) {
  if (!category) return 'General';
  if (typeof category === 'string') return category;
  return category.name || category.title || 'General';
}

function getInstructorName(instructor) {
  if (!instructor) return 'Unassigned';
  if (typeof instructor === 'string') return instructor;

  return (
    instructor.full_name ||
    instructor.name ||
    instructor.username ||
    instructor.email ||
    'Unassigned'
  );
}

function normalizeCourse(course) {
  return {
    ...course,
    id: course.id,
    title: course.title || 'Untitled Course',
    instructor: getInstructorName(course.instructor || course.instructor_name),
    category: getCategoryName(course.category),
    level: course.level || 'Beginner',
    status: course.status || 'pending_review',
    submittedAt: course.submittedAt || course.submitted_at || null,
    createdAt: course.createdAt || course.created_at || null,
    modulesCount:
      course.modulesCount ||
      course.modules_count ||
      course.sections_count ||
      course.section_count ||
      0,
  };
}

function StatusBadge({ status }) {
  const label = String(status || 'pending_review')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());

  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100/80 text-amber-900 border border-amber-300 shrink-0">
      <span
        className="w-1.5 h-1.5 mr-1.5 rounded-full bg-amber-600"
        aria-hidden="true"
      />
      {label}
    </span>
  );
}

function formatSubmissionDate(dateStr) {
  if (!dateStr) {
    return { formatted: 'Not available', relative: '' };
  }

  const date = new Date(dateStr);

  if (Number.isNaN(date.getTime())) {
    return { formatted: 'Not available', relative: '' };
  }

  const formatted = date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const diffMs = Math.max(0, Date.now() - date.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  let relative = 'Today';

  if (diffDays === 1) {
    relative = '1 day ago';
  } else if (diffDays > 1) {
    relative = `${diffDays} days ago`;
  }

  return { formatted, relative };
}

export default function CourseApprovals() {
  const [rawCourses, setRawCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('date-asc');

  const loadApprovalsQueue = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const data = await courseService.getPendingCourses();

      const courses = Array.isArray(data)
        ? data.map(normalizeCourse)
        : [];

      setRawCourses(courses);
    } catch (error) {
      console.error('Failed to load pending course approvals:', error);
      setRawCourses([]);
      setErrorMessage(
        error.message || 'Unable to load pending courses. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApprovalsQueue();
  }, [loadApprovalsQueue]);

  const pendingCourses = useMemo(() => {
    return rawCourses.filter(course =>
      String(course.status).toLowerCase() === 'pending_review'
    );
  }, [rawCourses]);

  const availableCategories = useMemo(() => {
    const categories = new Set();

    pendingCourses.forEach(course => {
      if (course.category) {
        categories.add(course.category);
      }
    });

    return Array.from(categories).sort();
  }, [pendingCourses]);

  const queueSummary = useMemo(() => {
    const count = pendingCourses.length;

    const dates = pendingCourses
      .map(course => new Date(course.submittedAt || course.createdAt || 0))
      .filter(date => !Number.isNaN(date.getTime()) && date.getTime() > 0);

    const oldestDate = dates.length
      ? new Date(Math.min(...dates.map(date => date.getTime())))
      : null;

    const oldestInfo = oldestDate
      ? formatSubmissionDate(oldestDate.toISOString())
      : { formatted: 'None', relative: '' };

    return {
      count,
      oldestFormatted: oldestInfo.formatted,
      oldestDaysAgo: oldestInfo.relative,
      categoryCount: availableCategories.length,
    };
  }, [pendingCourses, availableCategories]);

  const filteredSubmissions = useMemo(() => {
    let result = [...pendingCourses];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();

      result = result.filter(course =>
        (course.title || '').toLowerCase().includes(query) ||
        (course.instructor || '').toLowerCase().includes(query)
      );
    }

    if (categoryFilter !== 'ALL') {
      result = result.filter(
        course => course.category === categoryFilter
      );
    }

    result.sort((a, b) => {
      const dateA = new Date(
        a.submittedAt || a.createdAt || 0
      ).getTime();

      const dateB = new Date(
        b.submittedAt || b.createdAt || 0
      ).getTime();

      switch (sortBy) {
        case 'date-asc':
          return dateA - dateB;

        case 'date-desc':
          return dateB - dateA;

        case 'title-asc':
          return (a.title || '').localeCompare(b.title || '');

        case 'title-desc':
          return (b.title || '').localeCompare(a.title || '');

        default:
          return 0;
      }
    });

    return result;
  }, [pendingCourses, searchQuery, categoryFilter, sortBy]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setSortBy('date-asc');
  };

  return (
    <PageContainer>
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="mb-2">
        <Link
          to="/admin/courses"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#514940] hover:text-[#D92D2D] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D] rounded"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          <span>Back to Course Management</span>
        </Link>
      </nav>

      {/* Page Heading */}
      <div className="pb-6 border-b border-[#B6AA9A]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[#211E1A] font-sans leading-tight">
                Course Approvals
              </h1>

              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                {queueSummary.count} Pending Review
              </span>
            </div>

            <p className="mt-1.5 text-[14px] leading-relaxed text-[#514940]">
              Review, inspect curriculum quality, and approve or request
              changes for course submissions from instructors.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={loadApprovalsQueue}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-semibold rounded-lg bg-[#EAE3DA] text-[#211E1A] border border-[#B6AA9A] hover:bg-[#D6D0C8] disabled:opacity-50 transition-colors"
            >
              <svg
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h5M20 20v-5h-5M5.6 9A7 7 0 0118 6l2 3M18.4 15A7 7 0 016 18l-2-3"
                />
              </svg>
              Refresh Queue
            </button>

            <Link
              to="/admin/courses"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-[13px] font-semibold rounded-lg bg-[#EAE3DA] text-[#211E1A] border border-[#B6AA9A] hover:bg-[#D6D0C8] transition-colors"
            >
              View All Courses Catalog
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-6 space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
          <div className="bg-[#C8BBAA] border border-[#B6AA9A] rounded-xl p-4 sm:p-5 shadow-xs">
            <span className="text-[12px] sm:text-[13px] font-semibold text-[#514940] block">
              Pending Submissions
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-[26px] sm:text-[30px] font-bold text-amber-900 leading-none font-sans">
                {queueSummary.count}
              </span>
              <span className="text-xs text-[#514940]">
                courses awaiting review
              </span>
            </div>
            <span className="text-[11px] text-[#71675D] mt-2 block">
              Directly actionable by administrators
            </span>
          </div>

          <div className="bg-[#C8BBAA] border border-[#B6AA9A] rounded-xl p-4 sm:p-5 shadow-xs">
            <span className="text-[12px] sm:text-[13px] font-semibold text-[#514940] block">
              Oldest Submission
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-[20px] sm:text-[22px] font-bold text-[#211E1A] leading-none font-sans">
                {queueSummary.oldestFormatted}
              </span>
              {queueSummary.oldestDaysAgo && (
                <span className="text-xs font-medium text-[#D92D2D]">
                  ({queueSummary.oldestDaysAgo})
                </span>
              )}
            </div>
            <span className="text-[11px] text-[#71675D] mt-2 block">
              Longest waiting submission in queue
            </span>
          </div>

          <div className="bg-[#C8BBAA] border border-[#B6AA9A] rounded-xl p-4 sm:p-5 shadow-xs">
            <span className="text-[12px] sm:text-[13px] font-semibold text-[#514940] block">
              Categories Represented
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-[26px] sm:text-[30px] font-bold text-[#211E1A] leading-none font-sans">
                {queueSummary.categoryCount}
              </span>
              <span className="text-xs text-[#514940]">
                disciplines
              </span>
            </div>
            <span className="text-[11px] text-[#71675D] mt-2 block">
              Across submitted courses
            </span>
          </div>
        </div>

        {/* Error Message */}
        {errorMessage && (
          <div
            role="alert"
            className="p-4 rounded-lg border border-red-300 bg-red-50 text-red-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <p className="font-semibold text-sm">
                Unable to load approval queue
              </p>
              <p className="text-sm mt-1">{errorMessage}</p>
            </div>

            <button
              type="button"
              onClick={loadApprovalsQueue}
              disabled={isLoading}
              className="shrink-0 px-3 py-2 rounded-lg bg-red-700 text-white text-sm font-semibold hover:bg-red-800 disabled:opacity-50"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Search and Filters */}
        <div className="bg-[#C8BBAA] border border-[#B6AA9A] rounded-xl p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
            <div className="relative flex-1 min-w-[240px]">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#71675D]">
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </span>

              <input
                type="text"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                placeholder="Search queue by course title or instructor..."
                aria-label="Search pending submissions by course title or instructor"
                className="w-full pl-9 pr-8 py-2 text-[13px] bg-[#EAE3DA] text-[#211E1A] placeholder-[#71675D] border border-[#B6AA9A] rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D] focus-visible:bg-[#F3ECE4]"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-[#71675D] hover:text-[#211E1A]"
                  aria-label="Clear search query"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="approvals-category-filter"
                  className="text-[#514940] font-medium shrink-0"
                >
                  Category:
                </label>

                <select
                  id="approvals-category-filter"
                  value={categoryFilter}
                  onChange={event => setCategoryFilter(event.target.value)}
                  className="bg-[#EAE3DA] text-[#211E1A] border border-[#B6AA9A] rounded-lg px-2.5 py-1.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D]"
                >
                  <option value="ALL">
                    All Categories ({pendingCourses.length})
                  </option>

                  {availableCategories.map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="approvals-sort-filter"
                  className="text-[#514940] font-medium shrink-0"
                >
                  Sort:
                </label>

                <select
                  id="approvals-sort-filter"
                  value={sortBy}
                  onChange={event => setSortBy(event.target.value)}
                  className="bg-[#EAE3DA] text-[#211E1A] border border-[#B6AA9A] rounded-lg px-2.5 py-1.5 font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D]"
                >
                  <option value="date-asc">Oldest First (Priority)</option>
                  <option value="date-desc">Newest First</option>
                  <option value="title-asc">Title: A to Z</option>
                  <option value="title-desc">Title: Z to A</option>
                </select>
              </div>

              {(searchQuery ||
                categoryFilter !== 'ALL' ||
                sortBy !== 'date-asc') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#D92D2D] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D] rounded"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Approvals Table */}
        <div className="bg-[#C8BBAA] border border-[#B6AA9A] rounded-xl shadow-xs overflow-hidden">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center">
              <Loader size="medium" />
              <p className="mt-3 text-sm text-[#71675D]">
                Loading pending submissions queue...
              </p>
            </div>
          ) : errorMessage && rawCourses.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="text-sm text-[#514940]">
                The approval queue could not be loaded. Please try again.
              </p>
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="py-12 px-4">
              <EmptyState
                title={
                  pendingCourses.length === 0
                    ? 'No courses pending review'
                    : 'No matching submissions found'
                }
                description={
                  pendingCourses.length === 0
                    ? 'There are currently no courses waiting for review. New instructor submissions will appear here.'
                    : `No submissions match "${searchQuery}" with the selected category filter.`
                }
                action={
                  pendingCourses.length === 0 ? (
                    <Link
                      to="/admin/courses"
                      className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#EAE3DA] text-[#211E1A] border border-[#B6AA9A] hover:bg-[#D6D0C8] inline-block"
                    >
                      View All Courses
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="mt-3 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#EAE3DA] text-[#D92D2D] border border-[#B6AA9A] hover:bg-[#D6D0C8]"
                    >
                      Clear Search & Filters
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <caption className="sr-only">
                  Course approvals pending queue records
                </caption>

                <thead>
                  <tr className="border-b border-[#B6AA9A] bg-[#C1B3A0]/60 text-[#514940] uppercase tracking-wider text-[11px] font-bold">
                    <th scope="col" className="py-3 px-4 sm:px-5">
                      Course & Instructor
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Category
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Level & Scope
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Submitted Date
                    </th>
                    <th scope="col" className="py-3 px-3 text-center">
                      Status
                    </th>
                    <th scope="col" className="py-3 px-4 sm:px-5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#B6AA9A] bg-[#C8BBAA]">
                  {filteredSubmissions.map(course => {
                    const dateInfo = formatSubmissionDate(
                      course.submittedAt || course.createdAt
                    );

                    return (
                      <tr
                        key={course.id}
                        className="hover:bg-[#EAE3DA]/50 transition-colors"
                      >
                        <td className="py-3.5 px-4 sm:px-5 max-w-[280px] sm:max-w-[340px]">
                          <div className="min-w-0">
                            <span
                              className="font-semibold text-[14px] text-[#211E1A] line-clamp-1 leading-snug"
                              title={course.title}
                            >
                              {course.title}
                            </span>

                            <div className="text-[12px] text-[#514940] mt-0.5 flex flex-wrap items-center gap-x-2">
                              <span>
                                Instructor:{' '}
                                <strong className="font-medium text-[#211E1A]">
                                  {course.instructor}
                                </strong>
                              </span>

                              <span className="text-[#71675D] font-mono text-[11px]">
                                ID: {course.id}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-[#514940]">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#EAE3DA] text-[#514940] border border-[#B6AA9A]">
                            {course.category}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-[#514940] text-[12px]">
                          <div>
                            <span className="font-medium text-[#211E1A]">
                              {course.level}
                            </span>
                            <span className="text-[#71675D] block text-[11px]">
                              {course.modulesCount
                                ? `${course.modulesCount} modules`
                                : 'Standard curriculum'}
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-[12px]">
                          <div>
                            <span className="font-mono text-[#211E1A]">
                              {dateInfo.formatted}
                            </span>
                            {dateInfo.relative && (
                              <span className="text-[#D92D2D] block text-[11px] font-medium">
                                {dateInfo.relative}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-center">
                          <StatusBadge status={course.status} />
                        </td>

                        <td className="py-3.5 px-4 sm:px-5 whitespace-nowrap text-right">
                          <Link
                            to={`/admin/review/${course.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-[#D92D2D] text-white hover:bg-[#B91C1C] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D92D2D] shadow-2xs"
                            aria-label={`Review submission for ${course.title}`}
                          >
                            <span>Review Course</span>
                            <svg
                              className="w-3.5 h-3.5"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M9 5l7 7-7 7"
                              />
                            </svg>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Results Footer */}
          {!isLoading && filteredSubmissions.length > 0 && (
            <div className="p-3.5 sm:p-4 border-t border-[#B6AA9A] bg-[#C1B3A0]/40 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] sm:text-[13px] text-[#514940]">
              <div>
                Showing{' '}
                <strong className="text-[#211E1A]">
                  {filteredSubmissions.length}
                </strong>{' '}
                of{' '}
                <strong className="text-[#211E1A]">
                  {pendingCourses.length}
                </strong>{' '}
                pending submissions
                {(searchQuery || categoryFilter !== 'ALL') && (
                  <span className="text-[#71675D] ml-1">(filtered)</span>
                )}
              </div>

              <div className="text-[12px] text-[#71675D]">
                Select{' '}
                <strong className="text-[#211E1A]">Review Course</strong> to
                inspect syllabus details and make an approval decision.
              </div>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
