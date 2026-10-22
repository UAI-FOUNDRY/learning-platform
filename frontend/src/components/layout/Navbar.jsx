// frontend/src/components/layout/Navbar.jsx
import React, { useState, useEffect, useContext } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';

const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const logout = auth?.logout || null;

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleSectionNavigation = (e, sectionId) => {
    e.preventDefault();
    setMobileMenuOpen(false);

    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } else {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        window.history.replaceState(null, '', `/#${sectionId}`);
      }
    }
  };

  const getDashboardRoute = () => {
    if (!user) return '/login';
    const role = String(user.role || '').toLowerCase();
    if (role.includes('admin')) return '/admin/dashboard';
    if (role.includes('instructor')) return '/instructor/dashboard';
    return '/learner/dashboard';
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${
        isScrolled
          ? 'bg-mocha/95 backdrop-blur-md border-b border-cosmic shadow-warm-sm'
          : 'bg-mocha border-b border-cosmic/70'
      }`}
    >
      <nav
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between"
        aria-label="Global Navigation"
      >
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy rounded-xl p-1"
          >
            <div className="w-9 h-9 rounded-xl bg-burgundy flex items-center justify-center text-mocha shadow-warm-sm group-hover:bg-burgundy-hover transition-colors">
              <svg
                className="w-5 h-5 text-mocha stroke-[2.2]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            <span className="text-xl font-serif font-bold text-burgundy tracking-tight">
              Learn<span className="text-burgundy/80 italic ml-0.5">Space</span>
            </span>
          </Link>
        </div>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-3">
          <Link
            to="/"
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              location.pathname === '/' && !location.hash
                ? 'text-burgundy font-semibold border-b-2 border-burgundy bg-cosmic/10'
                : 'text-brown-soft hover:text-burgundy hover:bg-cosmic/15'
            }`}
          >
            Home
          </Link>
          <Link
            to="/courses"
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              location.pathname.startsWith('/courses')
                ? 'text-burgundy font-semibold border-b-2 border-burgundy bg-cosmic/10'
                : 'text-brown-soft hover:text-burgundy hover:bg-cosmic/15'
            }`}
          >
            Explore Courses
          </Link>
          <a
            href="/#how-it-works"
            onClick={(e) => handleSectionNavigation(e, 'how-it-works')}
            className="px-3.5 py-1.5 text-sm font-medium rounded-lg text-brown-soft hover:text-burgundy hover:bg-cosmic/15 transition-all duration-200"
          >
            How It Works
          </a>
          <a
            href="/#showcase"
            onClick={(e) => handleSectionNavigation(e, 'showcase')}
            className="px-3.5 py-1.5 text-sm font-medium rounded-lg text-brown-soft hover:text-burgundy hover:bg-cosmic/15 transition-all duration-200"
          >
            Workspace
          </a>
          <Link
            to="/about"
            className={`px-3.5 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 ${
              location.pathname === '/about'
                ? 'text-burgundy font-semibold border-b-2 border-burgundy bg-cosmic/10'
                : 'text-brown-soft hover:text-burgundy hover:bg-cosmic/15'
            }`}
          >
            About
          </Link>
        </div>

        {/* Desktop Auth Controls */}
        <div className="hidden lg:flex items-center gap-4">
          {user ? (
            <>
              <Link
                to={getDashboardRoute()}
                className="px-4 py-2 rounded-xl text-sm font-medium text-burgundy bg-mocha-surface border border-cosmic hover:border-burgundy hover:shadow-warm-sm active:scale-95 transition-all"
              >
                Dashboard
              </Link>
              {logout && (
                <button
                  type="button"
                  onClick={logout}
                  className="px-3 py-2 rounded-xl text-sm font-medium text-brown-soft hover:text-burgundy active:scale-95 transition-all"
                >
                  Sign Out
                </button>
              )}
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm font-medium text-brown-soft hover:text-burgundy transition-colors hover:underline underline-offset-4"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="nav-btn-primary active:scale-95"
              >
                Start Learning
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="p-2.5 rounded-xl text-burgundy hover:bg-mocha-surface border border-transparent hover:border-cosmic focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-burgundy"
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6 stroke-[2]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6 stroke-[2]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {/* Accessible Mobile Slide/Fade Menu */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden bg-mocha-surface border-b border-cosmic px-4 pt-3 pb-6 space-y-1 shadow-warm-md"
          role="region"
          aria-label="Mobile Navigation"
        >
          <Link
            to="/"
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-burgundy hover:bg-mocha transition-colors"
          >
            Home
          </Link>
          <Link
            to="/courses"
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-burgundy hover:bg-mocha transition-colors"
          >
            Explore Courses
          </Link>
          <a
            href="/#how-it-works"
            onClick={(e) => handleSectionNavigation(e, 'how-it-works')}
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-burgundy hover:bg-mocha transition-colors"
          >
            How It Works
          </a>
          <a
            href="/#showcase"
            onClick={(e) => handleSectionNavigation(e, 'showcase')}
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-burgundy hover:bg-mocha transition-colors"
          >
            Workspace
          </a>
          <Link
            to="/about"
            className="block px-3 py-2.5 rounded-xl text-base font-medium text-burgundy hover:bg-mocha transition-colors"
          >
            About
          </Link>

          <div className="pt-4 mt-3 border-t border-cosmic flex flex-col gap-2.5">
            {user ? (
              <>
                <Link
                  to={getDashboardRoute()}
                  className="w-full py-2.5 px-4 rounded-xl text-center text-sm font-semibold text-burgundy bg-mocha border border-cosmic"
                >
                  Dashboard
                </Link>
                {logout && (
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full py-2 px-4 rounded-xl text-center text-sm font-medium text-brown-soft hover:text-burgundy"
                  >
                    Sign Out
                  </button>
                )}
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="w-full py-2.5 px-4 rounded-xl text-center text-sm font-semibold text-burgundy border border-cosmic bg-mocha hover:bg-mocha-surface transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="nav-btn-primary w-full text-center"
                >
                  Start Learning
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;