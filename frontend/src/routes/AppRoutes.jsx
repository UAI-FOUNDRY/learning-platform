import React from 'react';
import { Routes, Route, Navigate, useParams } from 'react-router-dom';

// Layouts
import PublicLayout from '../layouts/PublicLayout';
import LearnerLayout from '../layouts/LearnerLayout';
import InstructorLayout from '../layouts/InstructorLayout';
import AdminLayout from '../layouts/AdminLayout';

// Public Pages
import Home from '../pages/public/Home';
import CourseCatalog from '../pages/public/CourseCatalog';
import CourseDetails from '../pages/public/CourseDetails';
import About from '../pages/public/About';
import Contact from '../pages/public/Contact';
import VerifyCertificate from '../pages/public/VerifyCertificate';

// Account pages (shared by every role)
import AccountProfile from '../pages/account/Profile';
import AccountNotifications from '../pages/account/Notifications';
import Announcements from '../pages/account/Announcements';

// Auth Pages
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword from '../pages/auth/ResetPassword';
import VerifyEmail from '../pages/auth/VerifyEmail';

// Learner Pages
import LearnerDashboard from '../pages/learner/Dashboard';
import MyLearning from '../pages/learner/MyLearning';
import CoursePlayer from '../pages/learner/CoursePlayer';
import Quiz from '../pages/learner/Quiz';
import Assignment from '../pages/learner/Assignment';
import Certificates from '../pages/learner/Certificates';
import Wishlist from '../pages/learner/Wishlist';
import LearnerCodingExercises from '../pages/learner/CodingExercises';
import CodingWorkspace from '../pages/learner/CodingWorkspace';
import AITutor from '../pages/learner/AITutor';
import Personalization from '../pages/learner/Personalization';
import Recommendations from '../pages/learner/Recommendations';

// Instructor Pages
import InstructorDashboard from '../pages/instructor/Dashboard';
import MyCourses from '../pages/instructor/MyCourses';
import CreateCourse from '../pages/instructor/CreateCourse';
import CourseEditor from '../pages/instructor/CourseEditor';
import Curriculum from '../pages/instructor/Curriculum';
import QuizBuilder from '../pages/instructor/QuizBuilder';
import Submissions from '../pages/instructor/Submissions';
import InstructorAnalytics from '../pages/instructor/Analytics';
import InstructorCodingExercises from '../pages/instructor/CodingExercises';

// Admin Pages
import AdminDashboard from '../pages/admin/Dashboard';
import Courses from '../pages/admin/Courses';
import CourseApprovals from '../pages/admin/CourseApprovals';
import CourseReview from '../pages/admin/CourseReview';
import Users from '../pages/admin/Users';
import Instructors from '../pages/admin/Instructors';
import InstructorRequests from '../pages/admin/InstructorRequests';
import Categories from '../pages/admin/Categories';
import Reports from '../pages/admin/Reports';
import Assessments from '../pages/admin/Assessments';
import Settings from '../pages/admin/Settings';
import ActivityLogs from '../pages/admin/ActivityLogs';
import Organizations from '../pages/admin/Organizations';
import LearningPaths from '../pages/admin/LearningPaths';

// Navigation Guards
import RoleRoute from '../components/navigation/RoleRoute';
import NotFound from '../components/navigation/NotFound';

/** Old instructor URLs now live on the curriculum screen. */
function RedirectTo({ path }) {
  const { id } = useParams();
  return <Navigate to={`/instructor/courses/${id}/${path}`} replace />;
}

function PreviewRedirect() {
  const { id } = useParams();
  return <Navigate to={`/courses/${id}`} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={<CourseCatalog />} />
        <Route path="/courses/:id" element={<CourseDetails />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/instructor/login" element={<Login defaultRole="instructor" />} />
        <Route path="/register" element={<Register />} />
        <Route path="/instructor/register" element={<Register defaultRole="instructor" />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/verify/:code" element={<VerifyCertificate />} />
      </Route>

      {/* Learner Routes - Requires learner role */}
      <Route element={<RoleRoute allowedRoles={['learner']} />}>
        <Route path="/learner" element={<LearnerLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<LearnerDashboard />} />
          <Route path="my-learning" element={<MyLearning />} />
          <Route path="courses" element={<CourseCatalog />} />
          <Route path="courses/:id" element={<CourseDetails />} />
          <Route path="player/:courseId" element={<CoursePlayer />} />
          <Route path="quiz/:quizId" element={<Quiz />} />
          <Route path="assignment/:assignmentId" element={<Assignment />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="wishlist" element={<Wishlist />} />
          <Route path="coding" element={<LearnerCodingExercises />} />
          <Route path="coding/:exerciseId" element={<CodingWorkspace />} />
          <Route path="tutor" element={<AITutor />} />
          <Route path="growth" element={<Personalization />} />
          <Route path="recommendations" element={<Recommendations />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="profile" element={<AccountProfile />} />
          <Route path="notifications" element={<AccountNotifications />} />
        </Route>
      </Route>

      {/* Instructor / Professor Routes - Requires instructor/professor role */}
      <Route element={<RoleRoute allowedRoles={['instructor', 'professor']} />}>
        <Route path="/instructor" element={<InstructorLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<InstructorDashboard />} />
          <Route path="courses" element={<MyCourses />} />
          <Route path="courses/new" element={<CreateCourse />} />
          <Route path="courses/:id/edit" element={<CourseEditor />} />
          <Route path="courses/:id/curriculum" element={<Curriculum />} />
          <Route path="courses/:id/content" element={<RedirectTo path="curriculum" />} />
          <Route path="courses/:id/quiz-builder" element={<QuizBuilder />} />
          <Route path="courses/:id/assignment-builder" element={<RedirectTo path="curriculum" />} />
          <Route path="courses/:id/preview" element={<PreviewRedirect />} />
          <Route path="submissions" element={<Submissions />} />
          <Route path="analytics" element={<InstructorAnalytics />} />
          <Route path="coding" element={<InstructorCodingExercises />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="profile" element={<AccountProfile />} />
          <Route path="notifications" element={<AccountNotifications />} />
        </Route>
      </Route>

      {/* Admin / Super Admin Routes */}
      <Route element={<RoleRoute allowedRoles={['super_admin', 'admin']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="courses" element={<Courses />} />
          <Route path="approvals" element={<CourseApprovals />} />
          <Route path="review/:id" element={<CourseReview />} />
          <Route path="users" element={<Users />} />
          <Route path="instructors" element={<Instructors />} />
          <Route path="instructor-requests" element={<InstructorRequests />} />
          <Route path="categories" element={<Categories />} />
          <Route path="reports" element={<Reports />} />
          <Route path="activity-logs" element={<ActivityLogs />} />
          <Route path="assessments" element={<Assessments />} />
          <Route path="organizations" element={<Organizations />} />
          <Route path="learning-paths" element={<LearningPaths />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="settings" element={<Settings />} />
          <Route path="notifications" element={<AccountNotifications />} />
          <Route path="profile" element={<AccountProfile />} />
        </Route>
      </Route>

      {/* Fallback Route */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
