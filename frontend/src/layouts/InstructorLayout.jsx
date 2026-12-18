import React from 'react';
import DashboardShell from '../components/layout/DashboardShell';

const NAV = {
  homePath: '/instructor/dashboard',
  profilePath: '/instructor/profile',
  notificationsPath: '/instructor/notifications',
  storageKey: 'learnspace_instructor_sidebar_collapsed',
  groups: [
    {
      items: [
        { to: '/instructor/dashboard', label: 'Dashboard', icon: 'home' },
        { to: '/instructor/courses', label: 'My courses', icon: 'book', end: true },
        { to: '/instructor/courses/new', label: 'New course', icon: 'plus' },
      ],
    },
    {
      title: 'Teaching',
      items: [
        { to: '/instructor/coding', label: 'Coding exercises', icon: 'code' },
        { to: '/instructor/submissions', label: 'Submissions', icon: 'inbox' },
        { to: '/instructor/announcements', label: 'Announcements', icon: 'megaphone' },
        { to: '/instructor/analytics', label: 'Analytics', icon: 'chart' },
      ],
    },
    {
      title: 'Account',
      items: [
        { to: '/instructor/notifications', label: 'Notifications', icon: 'bell' },
        { to: '/instructor/profile', label: 'Profile', icon: 'user' },
      ],
    },
  ],
};

export default function InstructorLayout() {
  return <DashboardShell nav={NAV} />;
}
