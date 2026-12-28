import React, { useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import 'react-toastify/dist/ReactToastify.css';
import Layout from "./components/modules/dashboard/Layout.jsx";
import { useSessionTimeout } from "./hooks/useSessionTimeout";
import TwoFactorResetModal from "./components/shared/twoFactor/TwoFactorResetModal";
import { PermissionProvider } from './contexts/PermissionContext';
import { SessionProvider } from './contexts/SessionContext';
import SecurityHelmet from "./components/shared/SecurityHelmet";
import Loader from "./components/shared/loader/Loader";
import { resetStudentPortalTheme } from "./utils/studentTheme";

// Lazy load components
const LoginPage = React.lazy(() => import("./components/modules/auth/login/LoginPage"));
const ForgetPassword = React.lazy(() => import("./components/modules/auth/forgot-password/ForgetPassword"));
const ConfirmPassword = React.lazy(() => import("./components/modules/auth/confirm-password/ConfirmPassword"));
const ServerError = React.lazy(() => import("./components/shared/error-pages/ServerError"));
const SessionTimeoutModal = React.lazy(() => import('./components/shared/user-profile/SessionTimeoutModal'));
import { DeleteConfirmModalContainer } from "./components/shared/modal/DeleteConfirmModal";

// Student Portal
const StudentPortalLayout = React.lazy(() => import("./components/student-portal/layout/StudentPortalLayout"));
const StudentDashboard = React.lazy(() => import("./components/student-portal/dashboard/StudentDashboard"));
const StudentTasks = React.lazy(() => import("./components/student-portal/tasks/StudentTasks"));
const StudentLevelHistory = React.lazy(() => import("./components/student-portal/progress/StudentLevelHistory"));
const StudentProfile = React.lazy(() => import("./components/student-portal/profile/StudentProfile"));
const StudentPermissions = React.lazy(() => import("./components/student-portal/permissions/StudentPermissions"));
const StudentDocuments = React.lazy(() => import("./components/student-portal/documents/StudentDocuments"));
const StudentPlacement = React.lazy(() => import("./components/student-portal/placement/StudentPlacement"));
const StudentReportCard = React.lazy(() => import("./components/student-portal/reportcard/StudentReportCard"));
const StudentFaculty = React.lazy(() => import("./components/student-portal/faculty/StudentFaculty"));
const StudentSyllabus = React.lazy(() => import("./components/student-portal/syllabus/StudentSyllabus"));
const StudentFeedback = React.lazy(() => import("./components/student-portal/feedback/StudentFeedback"));
const StudentSettings = React.lazy(() => import("./components/student-portal/settings/StudentSettings"));


// ✅ Protected Route Component (Admin/Faculty)
const ProtectedRoute = ({ children }) => {
  const token = localStorage.getItem("token");
  return token ? children : <Navigate to="/login" replace />;
};

// ✅ Student Protected Route
const StudentRoute = ({ children }) => {
  const token = localStorage.getItem("studentToken");
  const role = localStorage.getItem("role");
  return token && role === "student" ? children : <Navigate to="/login" replace />;
};

// Ensures login/auth and staff routes always stay strictly in light theme
const ThemeRouteGuard = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!pathname.startsWith("/student-portal")) {
      resetStudentPortalTheme();
    }
  }, [pathname]);
  return null;
};

function App() {
  const {
    showModal,
    isExpired,
    hasPasskey,
    isExtending,
    errorMessage,
    handleContinueWithPasskey,
    handleContinueSession,
    handleBackToWork,
    handleLogout,
  } = useSessionTimeout();

  return (
    <React.Suspense fallback={<Loader />}>
      <Router>
        <ThemeRouteGuard />
        <SecurityHelmet />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/otp-verification" element={<Navigate to="/login" replace />} />
          <Route path="/reset-password/:token" element={<ConfirmPassword />} />
          <Route path="/forget-password" element={<ForgetPassword />} />
          <Route path="/otp-enter" element={<Navigate to="/login" replace />} />
          <Route path="/google-success" element={<Navigate to="/login" replace />} />
          <Route path="/server-error" element={<ServerError />} />

          {/* Student Portal Routes */}
          <Route
            path="/student-portal"
            element={
              <StudentRoute>
                <StudentPortalLayout />
              </StudentRoute>
            }
          >
            <Route index element={<Navigate to="/student-portal/dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="syllabus" element={<StudentSyllabus />} />
            <Route path="tasks" element={<StudentTasks />} />
            <Route path="progress" element={<StudentLevelHistory />} />
            <Route path="leave-request" element={<StudentPermissions />} />
            <Route path="leave-requests" element={<StudentPermissions />} />
            <Route path="permissions" element={<StudentPermissions />} />
            <Route path="documents" element={<StudentDocuments />} />
            <Route path="placement" element={<StudentPlacement />} />
            <Route path="report-card" element={<StudentReportCard />} />
            <Route path="profile" element={<StudentProfile />} />
            <Route path="faculty" element={<StudentFaculty />} />
            <Route path="feedback" element={<StudentFeedback />} />
            <Route path="settings" element={<StudentSettings />} />
          </Route>

          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <SessionProvider>
                  <PermissionProvider>
                    <div className="bg-white">
                      <Layout />
                    </div>
                  </PermissionProvider>
                </SessionProvider>
              </ProtectedRoute>
            }
          />
        </Routes>
      </Router>

      <SessionTimeoutModal
        isOpen={showModal}
        isExpired={isExpired}
        hasPasskey={hasPasskey}
        isExtending={isExtending}
        errorMessage={errorMessage}
        onContinueWithPasskey={handleContinueWithPasskey}
        onContinueSession={handleContinueSession}
        onBackToWork={handleBackToWork}
        onLogout={handleLogout}
      />

      <TwoFactorResetModal />

      <DeleteConfirmModalContainer />

      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        style={{ zIndex: 99999 }}
      />
    </React.Suspense>
  );
}

export default App;


