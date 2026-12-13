import React from 'react';
import DashboardShell from '../components/layout/DashboardShell';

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

export default function AdminLayout() {
  return <DashboardShell nav={NAV} />;
}
