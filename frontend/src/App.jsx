import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AppRoutes from './routes/AppRoutes';
import ScrollToTop from './components/navigation/ScrollToTop';

// Keys written by earlier demo builds that stored fake data in the browser.
const STALE_KEYS = [
  'learnspace_learner_state',
  'learnspace_admin_reviews',
  'learnspace_admin_notifications_state',
  'learnspace_instructor_state',
  'learnspace_activity_logs',
  'learnspace_theme',
  'theme',
];

export default function App() {
  useEffect(() => {
    try {
      STALE_KEYS.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Storage may be unavailable (private mode); nothing to clean then.
    }
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
