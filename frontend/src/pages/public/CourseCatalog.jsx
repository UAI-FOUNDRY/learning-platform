import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { courseService } from '../../services/courseService';
import { getCatalogCategories } from '../../services/categoryPublic';
import CourseCard from '../../components/course/CourseCard';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import Icon from '../../components/common/Icon';
import { useDebounce } from '../../hooks/useDebounce';
import { COURSE_LEVELS } from '../../utils/constants';
import { useCatalogBase } from '../../hooks/useCatalogBase';

const PAGE_SIZE = 12;

/** Search box with a dropdown of matching published courses. */
function CourseSearch({ value, onChange, base }) {
  const navigate = useNavigate();
  const debounced = useDebounce(value, 200);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);

  useEffect(() => {
    const term = debounced.trim();
    if (term.length < 2) {
      setSuggestions([]);
      return undefined;
    }
    let cancelled = false;
    courseService
      .getCatalogCourses({ search: term, limit: 6 })
      .then((list) => !cancelled && (setSuggestions(list), setActive(-1)))
      .catch(() => !cancelled && setSuggestions([]));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const go = (course) => {
    setOpen(false);
    navigate(`${base}/${course.id}`);
  };

  const onKeyDown = (e) => {
    if (!open || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      go(suggestions[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && value.trim().length >= 2 && suggestions.length > 0;

  return (
    <div ref={boxRef} className="relative flex-1">
      <Icon
        name="search"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brown-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search by title or topic"
        aria-label="Search courses"
        role="combobox"
        aria-expanded={showList}
        aria-controls="course-suggestions"
        aria-autocomplete="list"
        autoComplete="off"
        className="w-full rounded-lg border border-mocha-border bg-white py-2.5 pl-9 pr-3 text-sm focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
      />
      {showList && (
        <ul
          id="course-suggestions"
          role="listbox"
          className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-mocha-border bg-white py-1 shadow-lg"
        >
          {suggestions.map((course, i) => (
            <li key={course.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(course)}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full items-baseline justify-between gap-3 px-3 py-2 text-left text-sm ${
                  i === active ? 'bg-mocha-surface' : ''
                }`}
              >
                <span className="truncate text-brown-soft">{course.title}</span>
                {course.categoryName && (
                  <span className="shrink-0 text-xs text-brown-muted">{course.categoryName}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function CourseCatalog() {
  const { inShell, base } = useCatalogBase();
  const [fallback, setFallback] = useState([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('search') || '');
  const debouncedQuery = useDebounce(query, 350);
  const category = searchParams.get('category') || '';
  const level = searchParams.get('level') || '';

  const [categories, setCategories] = useState([]);
  const [courses, setCourses] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getCatalogCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  // Keep the search box in the URL so results can be shared and survive refresh.
  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (debouncedQuery.trim()) next.set('search', debouncedQuery.trim());
    else next.delete('search');
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
  }, [debouncedQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = useCallback(
    async (pageNumber) => {
      // Ask for one extra course to know whether there is another page.
      const { courses: list } = await courseService.listCatalog({
        page: pageNumber,
        limit: PAGE_SIZE + 1,
        search: searchParams.get('search') || undefined,
        category_id: category || undefined,
        level: level || undefined,
      });
      return { items: list.slice(0, PAGE_SIZE), more: list.length > PAGE_SIZE };
    },
    [searchParams, category, level]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { items, more } = await fetchPage(1);
      setCourses(items);
      setHasMore(more);
      setPage(1);
    } catch (err) {
      setError(err.message);
      setCourses([]);
    } finally {
      setLoading(false);
    }
  }, [fetchPage]);

  useEffect(() => {
    load();
  }, [load]);

  // When a search finds nothing, offer other published courses instead of a dead end.
  const noResults = !loading && courses.length === 0;
  useEffect(() => {
    if (!noResults || fallback.length > 0) return;
    courseService
      .getCatalogCourses({ limit: inShell ? 3 : 4 })
      .then(setFallback)
      .catch(() => setFallback([]));
  }, [noResults]); // eslint-disable-line react-hooks/exhaustive-deps

  // Uses `skip` rather than `page`: page N with limit PAGE_SIZE + 1 would overlap the previous page.
  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const { courses: list } = await courseService.listCatalog({
        skip: page * PAGE_SIZE,
        limit: PAGE_SIZE + 1,
        search: searchParams.get('search') || undefined,
        category_id: category || undefined,
        level: level || undefined,
      });
      setCourses((prev) => [...prev, ...list.slice(0, PAGE_SIZE)]);
      setHasMore(list.length > PAGE_SIZE);
      setPage((p) => p + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const setFilter = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const clearAll = () => {
    setQuery('');
    setSearchParams({});
  };

  const filtered = Boolean(searchParams.get('search') || category || level);
  const selectClass =
    'rounded-lg border border-mocha-border bg-white px-3 py-2.5 text-sm text-brown-soft focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20';

  return (
    <div className={inShell ? '' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8'}>
      <div className="max-w-2xl">
        <h1
          className={
            inShell
              ? 'text-2xl font-semibold text-brown-soft'
              : 'font-serif text-3xl font-semibold text-brown-soft sm:text-4xl'
          }
        >
          Browse courses
        </h1>
        <p className={`text-brown-muted ${inShell ? 'mt-1 text-sm' : 'mt-2'}`}>
          Every course is free to join. Pick one and start today.
        </p>
      </div>

      <div className={`flex flex-col gap-3 md:flex-row ${inShell ? 'mt-6' : 'mt-8'}`}>
        <CourseSearch value={query} onChange={setQuery} base={base} />
        <select
          value={category}
          onChange={(e) => setFilter('category', e.target.value)}
          aria-label="Category"
          className={selectClass}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={level}
          onChange={(e) => setFilter('level', e.target.value)}
          aria-label="Level"
          className={selectClass}
        >
          <option value="">Any level</option>
          {COURSE_LEVELS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
        {filtered && (
          <Button variant="ghost" onClick={clearAll}>
            Clear
          </Button>
        )}
      </div>

      <div className="mt-8">
        <ErrorMessage message={error} onRetry={load} />
        {loading ? (
          <Loader />
        ) : courses.length === 0 && !error ? (
          <EmptyState
            icon={<Icon name="search" />}
            title={filtered ? 'No courses match your search' : 'No courses published yet'}
            description={
              filtered ? 'Try different words or remove a filter.' : 'Check back soon. New courses are added regularly.'
            }
            action={
              filtered && (
                <Button variant="secondary" onClick={clearAll}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : null}
        {!loading && courses.length === 0 && !error && filtered && fallback.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold text-brown-soft">You might like</h2>
            <div
              className={`mt-4 grid gap-6 sm:grid-cols-2 ${inShell ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'}`}
            >
              {fallback.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          </section>
        )}
        {loading || (courses.length === 0 && !error) ? null : (
          <>
            <div
              className={`grid gap-6 sm:grid-cols-2 ${inShell ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'}`}
            >
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
            {hasMore && (
              <div className="mt-10 flex justify-center">
                <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
                  Load more courses
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
