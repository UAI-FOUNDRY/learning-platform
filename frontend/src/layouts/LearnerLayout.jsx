import React from 'react';
import DashboardShell from '../components/layout/DashboardShell';

const NAV = {
  homePath: '/learner/dashboard',
  profilePath: '/learner/profile',
  notificationsPath: '/learner/notifications',
  storageKey: 'learnspace_learner_sidebar_collapsed',
  groups: [
    {
      items: [
        { to: '/learner/dashboard', label: 'Dashboard', icon: 'home' },
        { to: '/learner/my-learning', label: 'My learning', icon: 'book' },
        { to: '/learner/certificates', label: 'Certificates', icon: 'award' },
        { to: '/learner/wishlist', label: 'Wishlist', icon: 'heart' },
      ],
    },
    {
      title: 'Discover',
      items: [{ to: '/learner/courses', label: 'Browse courses', icon: 'search' }],
    },
    {
      title: 'Account',
      items: [
        { to: '/learner/notifications', label: 'Notifications', icon: 'bell' },
        { to: '/learner/profile', label: 'Profile', icon: 'user' },
      ],
    },
  ],
};

export default function LearnerLayout() {
  return <DashboardShell nav={NAV} />;
}
