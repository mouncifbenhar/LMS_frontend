import { Routes, Route, Navigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import MainLayout from "../components/MainLayout";
import ProtectedRoute from "../components/ProtectedRoute";
import RoleGuard from "../components/RoleGuard";

import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";
import CoursesPage from "../pages/CoursesPage";
import CourseDetailPage from "../pages/CourseDetailPage";
import LearnerDashboardPage from "../pages/LearnerDashboardPage";
import CoursePlayerPage from "../pages/CoursePlayerPage";
import TrainerCoursesPage from "../pages/TrainerCoursesPage";
import CourseBuilderPage from "../pages/CourseBuilderPage";
import CourseLearnersPage from "../pages/CourseLearnersPage";
import ForbiddenPage from "../pages/ForbiddenPage";
import NotFoundPage from "../pages/NotFoundPage";

function AppRouter() {
  const { loading } = useAuth();

  // Initial loading screen while verifying saved token with GET /api/auth/me
  if (loading) {
    return (
      <div className="center-screen">
        <div className="card center-box">
          <h2>EduLearn LMS</h2>
          <p>Chargement de votre session...</p>
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* Default route -> public catalog */}
        <Route path="/" element={<Navigate to="/courses" replace />} />

        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />

        {/* Protected Learner routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<RoleGuard allowedRoles={["learner"]} />}>
            <Route path="/dashboard" element={<LearnerDashboardPage />} />
            <Route path="/learn/:courseId" element={<CoursePlayerPage />} />
            <Route
              path="/learn/:courseId/modules/:moduleId"
              element={<CoursePlayerPage />}
            />
          </Route>

          {/* Protected Trainer routes */}
          <Route element={<RoleGuard allowedRoles={["trainer"]} />}>
            <Route path="/trainer/courses" element={<TrainerCoursesPage />} />
            <Route
              path="/trainer/courses/:courseId/builder"
              element={<CourseBuilderPage />}
            />
            <Route
              path="/trainer/courses/:courseId/learners"
              element={<CourseLearnersPage />}
            />
          </Route>
        </Route>

        {/* Explicit 403 and catch-all 404 */}
        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default AppRouter;
