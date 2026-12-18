import React, { useEffect, useMemo, useState } from 'react';
import DashboardShell from '../components/layout/DashboardShell';
import { INSTRUCTOR_REQUESTS_CHANGED_EVENT, instructorRequestService } from '../services/instructorRequestService';

const REFRESH_MS = 60_000;

const NAV = {
  homePath: '/admin/dashboard',
  profilePath: '/admin/profile',
  notificationsPath: '/admin/notifications',
  storageKey: 'learnspace_admin_sidebar_collapsed',
  groups: [
    {
      items: [{ to: '/admin/dashboard', label: 'Dashboard', icon: 'home' }],
    },
    {
      title: 'Content',
      items: [
        { to: '/admin/approvals', label: 'Course approvals', icon: 'clipboard' },
        { to: '/admin/courses', label: 'Courses', icon: 'book' },
        { to: '/admin/assessments', label: 'Assessments', icon: 'checkCircle' },
        { to: '/admin/categories', label: 'Categories', icon: 'folder' },
        { to: '/admin/learning-paths', label: 'Learning paths', icon: 'compass' },
      ],
    },
    {
      title: 'People',
      items: [
        { to: '/admin/users', label: 'Users', icon: 'users' },
        { to: '/admin/instructors', label: 'Instructors', icon: 'user' },
        {
          to: '/admin/instructor-requests',
          label: 'Instructor requests',
          icon: 'mail',
          badgeKey: 'instructorRequests',
        },
        { to: '/admin/organizations', label: 'Organizations', icon: 'building' },
      ],
    },
    {
      title: 'Platform',
      items: [
        { to: '/admin/reports', label: 'Reports', icon: 'chart' },
        { to: '/admin/activity-logs', label: 'Activity log', icon: 'list' },
        { to: '/admin/announcements', label: 'Announcements', icon: 'megaphone' },
        { to: '/admin/notifications', label: 'Notifications', icon: 'bell' },
        { to: '/admin/settings', label: 'Settings', icon: 'settings' },
      ],
    },
  ],
};

/** Pending instructor-request count for the sidebar. Silent (no badge) if unavailable. */
function usePendingInstructorRequests() {
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      instructorRequestService
        .counts()
        .then((c) => active && setPending(Number(c?.pending) || 0))
        .catch(() => active && setPending(0));
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener(INSTRUCTOR_REQUESTS_CHANGED_EVENT, refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(INSTRUCTOR_REQUESTS_CHANGED_EVENT, refresh);
    };
  }, []);

  return pending;
}

export default function AdminLayout() {
  const pendingRequests = usePendingInstructorRequests();
  const nav = useMemo(
    () => ({
      ...NAV,
      groups: NAV.groups.map((group) => ({
        ...group,
        items: group.items.map((item) =>
          item.badgeKey === 'instructorRequests' ? { ...item, badge: pendingRequests } : item
        ),
      })),
    }),
    [pendingRequests]
  );
  return <DashboardShell nav={nav} />;
}
