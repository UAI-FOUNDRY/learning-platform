import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { notificationService } from '../../services/notificationService';
import { formatRelativeTime } from '../../utils/formatDate';
import { initials } from '../../utils/course';
import Icon from '../common/Icon';
import { ShellContext } from './ShellContext';

const ROLE_LABELS = { learner: 'Learner', instructor: 'Instructor', super_admin: 'Administrator' };

const FOCUS_RING = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-burgundy/40';
const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

function useClickOutside(ref, onOutside) {
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [ref, onOutside]);
}

/** While `active`, Escape calls `onEscape` and puts focus back on `returnRef`. */
function useEscape(active, onEscape, returnRef) {
  useEffect(() => {
    if (!active) return undefined;
    const handler = (e) => {
      if (e.key === 'Escape') {
        onEscape();
        returnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [active, onEscape, returnRef]);
}

function Avatar({ user, size = 'h-8 w-8' }) {
  if (user?.avatar_url) {
    return <img src={user.avatar_url} alt="" className={`${size} rounded-full object-cover`} />;
  }
  return (
    <span
      className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-burgundy text-xs font-semibold text-white`}
    >
      {initials(user?.full_name || user?.email)}
    </span>
  );
}

function NotificationBell({ notificationsPath }) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const ref = useRef(null);
  const buttonRef = useRef(null);
  const navigate = useNavigate();
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close);
  useEscape(open, close, buttonRef);

  const refreshCount = useCallback(() => {
    notificationService
      .unreadCount()
      .then(setCount)
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = setInterval(refreshCount, 60000);
    window.addEventListener('focus', refreshCount);
    const unsubscribe = notificationService.subscribe(refreshCount);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refreshCount);
      unsubscribe();
    };
  }, [refreshCount]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      setLoading(true);
      try {
        setItems(await notificationService.list({ limit: 8 }));
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    }
  };

  const openItem = async (item) => {
    setOpen(false);
    if (!item.is_read) notificationService.markAsRead(item.id).catch(() => {});
    if (item.link_url && item.link_url.startsWith('/')) navigate(item.link_url);
  };

  const markAll = async () => {
    await notificationService.markAllAsRead().catch(() => {});
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  return (
    <div className="relative" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        className={`relative rounded-lg p-2 text-brown-muted hover:bg-mocha-surface hover:text-brown-soft ${FOCUS_RING}`}
        aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls="notifications-panel"
      >
        <Icon name="bell" />
        {count > 0 && (
          <span
            className="absolute right-0.5 top-0.5 min-w-[1.125rem] rounded-full bg-burgundy px-1 text-center text-xs font-semibold leading-[1.125rem] text-white"
            aria-hidden="true"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notifications-panel"
          className="fixed inset-x-4 top-16 z-40 overflow-hidden rounded-xl border border-mocha-border bg-white shadow-warm-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80"
        >
          <div className="flex items-center justify-between border-b border-mocha-border px-4 py-2.5">
            <span className="text-sm font-semibold text-brown-soft">Notifications</span>
            {count > 0 && (
              <button
                type="button"
                onClick={markAll}
                className={`rounded-sm text-xs font-medium text-burgundy hover:underline ${FOCUS_RING}`}
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <p className="px-4 py-6 text-center text-sm text-brown-muted" role="status">
                Loading…
              </p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-brown-muted">You're all caught up.</p>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openItem(item)}
                  className={`block w-full border-b border-mocha-border/60 px-4 py-3 text-left last:border-0 hover:bg-mocha-surface focus:outline-none focus-visible:bg-mocha-surface focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burgundy/40 ${
                    item.is_read ? '' : 'bg-burgundy/[0.03]'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {!item.is_read && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-burgundy" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-brown-soft">
                        {!item.is_read && <span className="sr-only">Unread: </span>}
                        {item.title}
                      </p>
                      {item.message && <p className="mt-0.5 text-xs text-brown-muted line-clamp-2">{item.message}</p>}
                      <p className="mt-1 text-xs text-brown-muted">{formatRelativeTime(item.created_at)}</p>
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
          <Link
            to={notificationsPath}
            onClick={() => setOpen(false)}
            className="block border-t border-mocha-border px-4 py-2.5 text-center text-xs font-medium text-burgundy hover:bg-mocha-surface focus:outline-none focus-visible:bg-mocha-surface focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burgundy/40"
          >
            View all<span className="sr-only"> notifications</span>
          </Link>
        </div>
      )}
    </div>
  );
}

function UserMenu({ user, profilePath, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const buttonRef = useRef(null);
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close);
  useEscape(open, close, buttonRef);

  const itemClass =
    'flex w-full items-center gap-2 px-4 py-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-burgundy/40';

  return (
    <div className="relative" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-mocha-surface ${FOCUS_RING}`}
        aria-expanded={open}
        aria-controls="account-menu-panel"
        aria-label="Account menu"
      >
        <Avatar user={user} />
        <span className="hidden max-w-[10rem] truncate text-sm font-medium text-brown-soft sm:block">
          {user?.full_name || user?.email}
        </span>
        <Icon name="chevronDown" className="hidden h-4 w-4 text-brown-muted sm:block" />
      </button>
      {open && (
        <div
          id="account-menu-panel"
          className="absolute right-0 z-40 mt-2 w-56 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-mocha-border bg-white py-1 shadow-warm-lg"
        >
          <div className="border-b border-mocha-border px-4 py-2.5">
            <p className="truncate text-sm font-medium text-brown-soft">{user?.full_name}</p>
            <p className="truncate text-xs text-brown-muted">{user?.email}</p>
          </div>
          {profilePath && (
            <Link to={profilePath} onClick={close} className={`${itemClass} text-brown-soft hover:bg-mocha-surface`}>
              <Icon name="user" className="h-4 w-4" /> Profile
            </Link>
          )}
          <Link to="/" onClick={close} className={`${itemClass} text-brown-soft hover:bg-mocha-surface`}>
            <Icon name="home" className="h-4 w-4" /> Public site
          </Link>
          <div className="my-1 border-t border-mocha-border" role="separator" />
          <button type="button" onClick={onLogout} className={`${itemClass} text-red-700 hover:bg-red-50`}>
            <Icon name="logout" className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function SidebarNav({ groups, collapsed, onNavigate }) {
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Main">
      {groups.map((group, index) => (
        <div key={group.title || index}>
          {group.title && !collapsed && (
            <p className="mb-1.5 px-3 text-xs font-medium uppercase tracking-wide text-brown-muted">{group.title}</p>
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${FOCUS_RING} ${
                      collapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-burgundy/10 font-medium text-burgundy'
                        : 'text-brown-muted hover:bg-mocha-surface hover:text-brown-soft'
                    }`
                  }
                >
                  <span className="relative shrink-0">
                    <Icon name={item.icon} className="h-[18px] w-[18px]" />
                    {item.badge > 0 && collapsed && (
                      <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-burgundy" aria-hidden="true" />
                    )}
                  </span>
                  <span className={collapsed ? 'sr-only' : 'truncate'}>
                    {item.label}
                    {item.badge > 0 && collapsed && `, ${item.badge} pending`}
                  </span>
                  {item.badge > 0 && !collapsed && (
                    <span
                      className="ml-auto rounded-full bg-burgundy px-1.5 py-px text-[11px] font-semibold leading-4 text-white"
                      aria-label={`${item.badge} pending`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/**
 * Sidebar + top bar used by the learner, instructor and admin areas.
 * `nav` is { groups, profilePath, notificationsPath, homePath, storageKey }.
 */
export default function DashboardShell({ nav }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(nav.storageKey) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(nav.storageKey, String(collapsed));
    } catch {
      // Not important if this cannot be stored.
    }
  }, [collapsed, nav.storageKey]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Mobile drawer acts as a modal dialog: focus moves in, Tab stays inside,
  // Escape closes it, the page behind doesn't scroll, and focus returns to the menu button.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const panel = drawerRef.current;
    const returnTo = menuButtonRef.current;
    panel?.querySelector(FOCUSABLE)?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = [...panel.querySelectorAll(FOCUSABLE)];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      returnTo?.focus();
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const brand = (compact) => (
    <Link
      to={nav.homePath}
      className={`flex items-center gap-2.5 rounded-lg ${FOCUS_RING}`}
      aria-label="LearnSpace home"
    >
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-burgundy text-white"
        aria-hidden="true"
      >
        <Icon name="book" className="h-[18px] w-[18px]" />
      </span>
      {!compact && (
        <span className="font-serif text-lg font-semibold text-brown-soft" aria-hidden="true">
          LearnSpace
        </span>
      )}
    </Link>
  );

  const footer = (compact) => (
    <div className={`border-t border-mocha-border p-3 ${compact ? 'flex justify-center' : ''}`}>
      {compact ? (
        <Avatar user={user} />
      ) : (
        <div className="flex items-center gap-2.5">
          <Avatar user={user} />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-brown-soft">{user?.full_name || user?.email}</p>
            <p className="text-xs text-brown-muted">{ROLE_LABELS[user?.role] || ''}</p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen min-h-dvh bg-mocha-surface text-brown-soft">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-lg bg-burgundy px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:outline-none focus:ring-2 focus:ring-burgundy/40 focus:ring-offset-2"
      >
        Skip to main content
      </a>
      {/* Desktop sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen h-dvh shrink-0 flex-col border-r border-mocha-border bg-mocha-card transition-[width] duration-200 lg:flex ${
          collapsed ? 'w-[4.5rem]' : 'w-60'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-mocha-border px-4 ${collapsed ? 'justify-center' : 'justify-between'}`}
        >
          {brand(collapsed)}
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className={`rounded-md p-2 text-brown-muted hover:bg-mocha-surface ${FOCUS_RING}`}
              aria-label="Collapse sidebar"
            >
              <Icon name="chevronLeft" className="h-4 w-4" />
            </button>
          )}
        </div>
        {collapsed && (
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className={`mx-auto mt-3 rounded-md p-2 text-brown-muted hover:bg-mocha-surface ${FOCUS_RING}`}
            aria-label="Expand sidebar"
          >
            <Icon name="chevronRight" className="h-4 w-4" />
          </button>
        )}
        <SidebarNav groups={nav.groups} collapsed={collapsed} />
        {footer(collapsed)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="relative flex w-72 max-w-[85vw] flex-col bg-mocha-card"
          >
            <div className="flex h-16 items-center justify-between border-b border-mocha-border px-4">
              {brand(false)}
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className={`rounded-md p-1.5 text-brown-muted hover:bg-mocha-surface ${FOCUS_RING}`}
                aria-label="Close menu"
              >
                <Icon name="close" />
              </button>
            </div>
            <SidebarNav groups={nav.groups} collapsed={false} onNavigate={() => setMobileOpen(false)} />
            {footer(false)}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-mocha-border bg-mocha-card/95 px-4 backdrop-blur sm:px-6">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            className={`rounded-lg p-2 text-brown-muted hover:bg-mocha-surface lg:hidden ${FOCUS_RING}`}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
          >
            <Icon name="menu" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-1 sm:gap-2">
            <NotificationBell notificationsPath={nav.notificationsPath} />
            <UserMenu user={user} profilePath={nav.profilePath} onLogout={handleLogout} />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
        >
          <ShellContext.Provider value={true}>
            <Outlet />
          </ShellContext.Provider>
        </main>
      </div>
    </div>
  );
}
