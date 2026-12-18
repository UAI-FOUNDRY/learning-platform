import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getDashboardRoute } from '../../context/AuthContext';
import Icon from '../common/Icon';

const LINKS = [
  { to: '/courses', label: 'Courses' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm transition-colors ${
    isActive ? 'font-medium text-burgundy' : 'text-brown-soft hover:text-burgundy'
  }`;

/** Top navigation for the public site (home, catalog, auth pages). */
export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const dashboard = user ? getDashboardRoute(user.role) || '/' : null;

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-mocha-border bg-mocha/95 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Main">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-burgundy text-white">
            <Icon name="book" className="h-[18px] w-[18px]" />
          </span>
          <span className="font-serif text-xl font-semibold text-brown-soft">LearnSpace</span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <button type="button" onClick={handleLogout} className="text-sm text-brown-muted hover:text-burgundy">
                Sign out
              </button>
              <Link to={dashboard} className="nav-btn-primary">
                My dashboard
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className="text-sm text-brown-soft hover:text-burgundy">
                Sign in
              </Link>
              <Link to="/register" className="nav-btn-primary">
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          className="rounded-lg p-2 text-brown-soft hover:bg-mocha-surface md:hidden"
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
        >
          <Icon name={menuOpen ? 'close' : 'menu'} />
        </button>
      </nav>

      {menuOpen && (
        <div className="space-y-1 border-t border-mocha-border bg-mocha-surface px-4 pb-5 pt-3 md:hidden">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={({ isActive }) => `block ${linkClass({ isActive })}`}>
              {link.label}
            </NavLink>
          ))}
          <div className="mt-3 flex flex-col gap-2 border-t border-mocha-border pt-4">
            {user ? (
              <>
                <Link to={dashboard} className="nav-btn-primary justify-center">
                  My dashboard
                </Link>
                <button type="button" onClick={handleLogout} className="py-2 text-sm text-brown-muted">
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/register" className="nav-btn-primary justify-center">
                  Get started
                </Link>
                <Link to="/login" className="py-2 text-center text-sm text-brown-soft">
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
