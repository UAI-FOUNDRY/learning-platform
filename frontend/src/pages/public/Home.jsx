import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { courseService } from '../../services/courseService';
import { getCatalogCategories } from '../../services/categoryPublic';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardRoute } from '../../context/AuthContext';
import CourseCard from '../../components/course/CourseCard';
import Icon from '../../components/common/Icon';

const STEPS = [
  {
    icon: 'search',
    title: 'Pick a course',
    text: 'Browse by topic or level and read the full outline before you join.',
  },
  {
    icon: 'play',
    title: 'Learn at your pace',
    text: 'Watch lectures, take notes on the video, and ask the instructor questions.',
  },
  {
    icon: 'award',
    title: 'Show what you know',
    text: 'Pass quizzes, hand in assignments and get a certificate anyone can verify.',
  },
];

function HeroSearch() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        navigate(query.trim() ? `/courses?search=${encodeURIComponent(query.trim())}` : '/courses');
      }}
      className="mt-8 flex max-w-xl flex-col gap-2 sm:flex-row"
      role="search"
    >
      <div className="relative flex-1">
        <Icon
          name="search"
          className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-brown-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What do you want to learn?"
          aria-label="Search courses"
          className="w-full rounded-lg border border-mocha-border bg-white py-3 pl-11 pr-3 text-base focus:border-burgundy focus:outline-none focus:ring-2 focus:ring-burgundy/20"
        />
      </div>
      <button type="submit" className="btn-primary">
        Search
      </button>
    </form>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [courses, setCourses] = useState(null);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    courseService
      .getCatalogCourses({ limit: 8 })
      .then(setCourses)
      .catch(() => setCourses([]));
    getCatalogCategories()
      .then(setCategories)
      .catch(() => {});
  }, []);

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-mocha-border">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-24">
          <div>
            <h1 className="font-serif text-4xl font-semibold leading-[1.1] text-brown-soft sm:text-5xl">
              Learn something new. <span className="text-burgundy">Build something real.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-brown-muted">
              Courses taught by working instructors, with quizzes, assignments and certificates to show for it. Free to
              join.
            </p>
            <HeroSearch />
            <p className="mt-4 text-sm text-brown-muted">
              {user ? (
                <Link to={getDashboardRoute(user.role) || '/'} className="font-medium text-burgundy hover:underline">
                  Go to your dashboard →
                </Link>
              ) : (
                <>
                  New here?{' '}
                  <Link to="/register" className="font-medium text-burgundy hover:underline">
                    Create a free account
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="hidden lg:block">
            <img
              src="/images/courses/lecture_preview.jpg"
              alt="A laptop on a desk with code open in an editor"
              className="aspect-[4/3] w-full rounded-2xl border border-mocha-border object-cover shadow-warm-lg"
            />
          </div>
        </div>
      </section>

      {/* Featured courses */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-brown-soft sm:text-3xl">New on LearnSpace</h2>
            <p className="mt-1 text-brown-muted">The latest courses from our instructors.</p>
          </div>
          <Link to="/courses" className="hidden shrink-0 text-sm font-medium text-burgundy hover:underline sm:block">
            See all courses →
          </Link>
        </div>
        <div className="mt-8">
          {courses === null ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-72 animate-pulse rounded-xl bg-mocha-surface" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <p className="rounded-xl border border-dashed border-mocha-border p-8 text-center text-brown-muted">
              The first courses are on their way. Check back soon.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
        <Link
          to="/courses"
          className="mt-6 block text-center text-sm font-medium text-burgundy hover:underline sm:hidden"
        >
          See all courses →
        </Link>
      </section>

      {/* How it works */}
      <section className="border-y border-mocha-border bg-mocha-card">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="font-serif text-2xl font-semibold text-brown-soft sm:text-3xl">How it works</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-burgundy/10 text-burgundy">
                  <Icon name={step.icon} />
                </span>
                <h3 className="mt-4 font-semibold text-brown-soft">
                  {i + 1}. {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-brown-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="font-serif text-2xl font-semibold text-brown-soft sm:text-3xl">Explore by topic</h2>
          <div className="mt-6 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Link
                key={c.id}
                to={`/courses?category=${c.id}`}
                className="rounded-full border border-mocha-border bg-white px-4 py-2 text-sm text-brown-soft hover:border-burgundy hover:text-burgundy"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Teach */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-burgundy px-8 py-10 text-white md:flex-row md:items-center">
          <div>
            <h2 className="font-serif text-2xl font-semibold">Teach on LearnSpace</h2>
            <p className="mt-2 max-w-xl text-white/80">
              Build a course with video lectures, quizzes and assignments. Our team reviews every course before it goes
              live.
            </p>
          </div>
          <Link
            to="/register?role=instructor"
            className="shrink-0 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-burgundy hover:bg-mocha-card"
          >
            Become an instructor
          </Link>
        </div>
      </section>
    </div>
  );
}
