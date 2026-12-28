import Sidebar from '../../shared/sidebar/Sidebar';
import { SidebarProvider } from '../../../contexts/SidebarContext';
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import SecurityHelmet from '../../shared/SecurityHelmet';
import AdminDashboard from "./AdminDashboard";
import StudentDetailTable from "../students/StudentDetailTable";
import DepartmentSelector from "../students/DepartmentSelector";
import StudentEditPage from "../students/StudentEditPage";
import StudentReport from "../students/StudentReport";
import StudentReportForm from "../students/StudentReportForm";
import StudentLevelData from "../students/StudentLevelData";
import StudentLevelInterviewHistory from "../students/StudentLevelInterviewHistory";
import PlacementReadyStudents from "../placements/PlacementReadyStudents";
import RoleBasedPlacementDashboard from "../placements/dashboard/RoleBasedPlacementDashboard";
import DepartmentPlacementDetail from "../placements/dashboard/DepartmentPlacementDetail";
import StudentPermission from "../students/StudentPermission";
import LeaveRequests from "../students/LeaveRequests";
import PlacementRecords from "../placements/PlacementRecords";
import PlacementPost from "../placements/PlacementPost";
import CompanyDetail from "../placements/CompanyDetail";
import PlacedStudents from "../placements/PlacedStudents";
import PlacedStudentsList from "../placements/PlacedStudentsList";
import InternshipStudents from "../placements/InternshipStudents";
import InterviewHistory from "../placements/InterviewHistory";
import InterviewRoundsHistory from "../placements/InterviewRoundsHistory";
import PageNotFound from "../../shared/error-pages/PageNotFound";
import ProtectedRoute from '../../shared/protected-route/ProtectedRoute';
import { usePermissions } from '../../../hooks/usePermissions';
import { useSelector } from 'react-redux';
import { ShieldAlert } from 'lucide-react';
import AttendanceDetails from "../attendance/AttendanceDetails";
import UsersManagement from "../users/UsersManagement";
import UserProfile from "../users/UserProfile";
import DepartmentManagement from "../settings/departments/DepartmentManagement";
import UserPermission from "../users/UserPermission";
import SubDepartment from "../settings/departments/SubDepartment";
import ShowLevels from "../settings/levels/ShowLevels";
import DepartmentDetails from "../settings/departments/DepartmentDetails";
import SubdepartmentDetails from "../settings/departments/SubdepartmentDetails";
import ShowSubLevelTablesData from "../settings/levels/ShowSubLevelTablesData";
import SubLevelManagement from "../settings/levels/SubLevelManagement";
import StudentProfilePage from "../settings/levels/StudentProfilePage";
import StudentTaskBoard from "../settings/levels/StudentTaskBoard";
import StudentArchivePage from "../students/StudentArchivePage";
import TaskManagement from "../settings/tasks/TaskManagement";
import TaskList from "../students/TaskList";
import SettingFIle from "../settings/SettingFIle";
// import Supportfile from "../settings/Supportfile";
import SessionManagement from "../settings/sessions/SessionManagement";
import CurriculumManagement from "../settings/curriculum/CurriculumManagement";
import PlacementDriveManagement from "../placements/PlacementDriveManagement";
import ResumeSharingScreen from "../placements/ResumeSharingScreen";
import ActivityLogs from "../activity/ActivityLogs";
import ReleaseNotes from "../release-notes/ReleaseNotes";
import DailyScheduleList from "../schedule/DailyScheduleList";
import DailyScheduleEditor from "../schedule/DailyScheduleEditor";
import SuperAdminFeedback from "../feedback/SuperAdminFeedback";

// admin/superadmin → DepartmentSelector, faculty → direct StudentDetailTable
const RoleBasedStudentPage = () => {
  return <DepartmentSelector />;
};

const STAFF_ROLES = ["superadmin", "admin", "faculty", "hod", "placement_officer", "coordinator"];

const routeTitleMap = {
    "/": "Dashboard",
    "/attendance-details": "Attendance Details",
    "/user-management": "User Management",
    "/roles-permissions": "Roles & Permissions",
    "/roles-and-permissions": "Roles & Permissions",
    "/user-permission": "Roles & Permissions",
    "/student-detail-table": "Student Records",
    "/leave-requests": "Leave Requests",
    "/student-permission": "Student Permissions",
    "/readiness-status": "Placement Readiness",
    "/placements/dashboard": "Placement Dashboard",
    "/placements/drives": "Placement Drives",
    "/placements/resume-sharing": "Resume Sharing",
    "/placements/internship": "Internship Students",
    "/placements/placed": "Placed Students",
    "/placement-interview-record": "Placement Interview Records",
    "/company-details": "Company Details",
    "/placement-post": "Placement Posts",
    "/department-management": "Department Management",
    "/subdepartments": "Sub-Departments",
    "/levels": "Levels Management",
    "/task-management": "Task Management",
    "/curriculum-management": "Curriculum Management",
    "/daily-schedule": "Daily Schedule",
    "/daily-schedule/create": "Create Daily Schedule",
    "/feedback": "Faculty Feedback",
    "/session-management": "Session Management",
    "/activity-logs": "Activity Logs",
    "/release-notes": "Release Notes",
    "/settings": "Settings",
    // "/support": "Support & Help",
};

const NoPermissionsAssigned = () => (
  <div className="min-h-screen flex items-center justify-center p-6 bg-[#F8F7F5]">
    <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 text-center space-y-4">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600">
        <ShieldAlert size={28} />
      </div>
      <h1 className="text-xl font-black text-slate-800">No Permissions Assigned</h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        Your account currently has <span className="font-bold text-slate-800">0 page permissions</span>.
        Please contact your <span className="font-bold text-orange-600">SuperAdmin</span> to grant access to the required modules.
      </p>
      <p className="text-xs text-slate-400">
        Once permissions are granted, refresh this page or log out from the profile menu below.
      </p>
    </div>
  </div>
);

const HomeRoute = () => {
  const { hasPermission } = usePermissions();
  const authRole = useSelector((state) => state.auth?.role || state.auth?.user?.role);
  const role = String(authRole || '').toLowerCase().trim();
  if (role === 'superadmin' || hasPermission('Page_Dashboard', 'read')) {
    return <AdminDashboard />;
  }
  return <NoPermissionsAssigned />;
};

const Layout = () => {
    const role = localStorage.getItem('role');
    const location = useLocation();

    if (role === 'student') {
        return <Navigate to="/student-portal/dashboard" replace />;
    }

    const getPageTitle = () => {
        if (routeTitleMap[location.pathname]) {
            return `${routeTitleMap[location.pathname]} - Admin Portal`;
        }
        if (location.pathname.startsWith("/student-detail-table")) return "Student Records - Admin Portal";
        if (location.pathname.startsWith("/student/leveldata")) return "Student Level Data - Admin Portal";
        if (location.pathname.startsWith("/student-profile")) return "Student Profile - Admin Portal";
        if (location.pathname.startsWith("/placements/department")) return "Department Placements - Admin Portal";
        if (location.pathname.startsWith("/placement/company")) return "Placed Students - Admin Portal";
        if (location.pathname.startsWith("/subdepartment")) return "Department Hierarchy - Admin Portal";
        return "Admin Portal";
    };

    return (
        <div className="h-screen overflow-hidden">
            <SecurityHelmet title={getPageTitle()} />
            <SidebarProvider>
                <Sidebar>
                <Routes>
                    <Route path="/" element={<ProtectedRoute allowedRoles={STAFF_ROLES}><HomeRoute /></ProtectedRoute>} />
                    <Route path="/dashboard" element={<Navigate to="/" replace />} />
                    {/* <Route path="/attendance-details" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_AttendanceDetails", access: "read" }}><AttendanceDetails /></ProtectedRoute>} /> */}
                    <Route path="/user-management" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_UserManagement", access: "read" }}><UsersManagement /></ProtectedRoute>} />
                    <Route path="/user-profile/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES}><UserProfile /></ProtectedRoute>} />
                    <Route path="/student/edit/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentEdit", access: "update" }}><StudentEditPage /></ProtectedRoute>} />
                    <Route path="/student-detail-table" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_AdmittedStudents", access: "read" }}><RoleBasedStudentPage /></ProtectedRoute>} />
                    <Route path="/student-detail-table/:subDepartmentId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_AdmittedStudents", access: "read" }}><StudentDetailTable /></ProtectedRoute>} />
                    <Route path="/student/leveldata/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_AdmittedStudents", access: "read" }}><StudentLevelData /></ProtectedRoute>} />
                    <Route path="/student-profile/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentProfile", access: "read" }}><StudentProfilePage /></ProtectedRoute>} />
                    <Route path="/student/:id/archive" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_AdmittedStudents", access: "read" }}><StudentArchivePage /></ProtectedRoute>} />
                    <Route path="/student/:id/report/edit" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentReportEdit", access: "update" }}><StudentReportForm /></ProtectedRoute>} />
                    <Route path="/student/:id/report" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentReport", access: "read" }}><StudentReport /></ProtectedRoute>} />
                    <Route path="/student-level-interviews/:studentId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentLevelInterviewHistory", access: "read" }}><StudentLevelInterviewHistory /></ProtectedRoute>} />
                    <Route path="/student/:id/task-list" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_TaskManagement", access: "read" }}><TaskList /></ProtectedRoute>} />
                    <Route path="/student-permission" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_DummyStudents", access: "read" }}><StudentPermission /></ProtectedRoute>} />
                    <Route path="/leave-requests" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_LeaveRequests", access: "read" }}><LeaveRequests /></ProtectedRoute>} />
                    <Route path="/readiness-status" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Placement", access: "read" }}><PlacementReadyStudents /></ProtectedRoute>} />
                    <Route path="/placements/dashboard" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacementDashboard", access: "read" }}><RoleBasedPlacementDashboard /></ProtectedRoute>} />
                    <Route path="/placements/drives" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacementDrives", access: "read" }}><PlacementDriveManagement /></ProtectedRoute>} />
                    <Route path="/placements/resume-sharing" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_ResumeSharing", access: "read" }}><ResumeSharingScreen /></ProtectedRoute>} />
                    <Route path="/placements/internship" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Placement", access: "read" }}><InternshipStudents /></ProtectedRoute>} />
                    <Route path="/placements/placed" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacedStudents", access: "read" }}><PlacedStudentsList /></ProtectedRoute>} />
                    <Route path="/placements/department/:subDepartmentId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacementDashboard", access: "read" }}><DepartmentPlacementDetail /></ProtectedRoute>} />
                    <Route path="/placement-interview-record" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacementRecords", access: "read" }}><PlacementRecords /></ProtectedRoute>} />
                    <Route path="/company-details" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_CompanyDetails", access: "read" }}><CompanyDetail /></ProtectedRoute>} />
                    <Route path="/placement/company/:companyId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_CompanyDetails", access: "read" }}><PlacedStudents /></ProtectedRoute>} />
                    <Route path="/placement-post" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_PlacedStudents", access: "read" }}><PlacementPost /></ProtectedRoute>} />
                    <Route path="/interview-history/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Placement", access: "read" }}><InterviewHistory /></ProtectedRoute>} />
                    <Route path="/interview-rounds-history/:studentId/:interviewId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Placement", access: "read" }}><InterviewRoundsHistory /></ProtectedRoute>} />
                    <Route path="/department-management" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Department", access: "read" }}><DepartmentManagement /></ProtectedRoute>} />
                    <Route path="/department-details/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Department", access: "read" }}><DepartmentDetails /></ProtectedRoute>} />
                    <Route path="/subdepartment/:id/levels" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SubDepartment", access: "read" }}><SubdepartmentDetails /></ProtectedRoute>} />
                    <Route path="/subdepartment/:id/level/:levelId" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SubLevel", access: "read" }}><SubLevelManagement /></ProtectedRoute>} />
                    <Route path="/subdepartment-details" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SubDepartment", access: "read" }}><SubdepartmentDetails /></ProtectedRoute>} />
                    <Route path="/show-sublevel-tables" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SubLevel", access: "read" }}><ShowSubLevelTablesData /></ProtectedRoute>} />
                    <Route path="/setting/student-profile" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentProfile", access: "read" }}><StudentProfilePage /></ProtectedRoute>} />
                    <Route path="/student/task-board" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_StudentTaskBoard", access: "read" }}><StudentTaskBoard /></ProtectedRoute>} />
                    <Route path="/task-management" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_TaskManagement", access: "read" }}><TaskManagement /></ProtectedRoute>} />
                    <Route path="/subdepartments" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SubDepartment", access: "read" }}><SubDepartment /></ProtectedRoute>} />
                    <Route path="/levels" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Level", access: "read" }}><ShowLevels /></ProtectedRoute>} />
                    <Route path="/user-permission" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Tab_RolesAndPermissions", access: "read" }}><UserPermission /></ProtectedRoute>} />
                    <Route path="/roles-permissions" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Tab_RolesAndPermissions", access: "read" }}><UserPermission /></ProtectedRoute>} />
                    <Route path="/roles-and-permissions" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Tab_RolesAndPermissions", access: "read" }}><UserPermission /></ProtectedRoute>} />
                    <Route path="/settings" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Settings", access: "read" }}><SettingFIle /></ProtectedRoute>} />
                    {/* <Route path="/support" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Support", access: "read" }}><Supportfile /></ProtectedRoute>} /> */}
                    <Route path="/curriculum-management" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_CurriculumManagement", access: "read" }}><CurriculumManagement /></ProtectedRoute>} />
                    <Route path="/daily-schedule" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_DailySchedule", access: "read" }}><DailyScheduleList /></ProtectedRoute>} />
                    <Route path="/daily-schedule/create" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_DailySchedule", access: "create" }}><DailyScheduleEditor /></ProtectedRoute>} />
                    <Route path="/daily-schedule/edit/:id" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_DailySchedule", access: "update" }}><DailyScheduleEditor /></ProtectedRoute>} />
                    <Route path="/feedback" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_Feedback", access: "read" }}><SuperAdminFeedback /></ProtectedRoute>} />
                    <Route path="/session-management" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_SessionManagement", access: "read" }}><SessionManagement /></ProtectedRoute>} />
                    <Route path="/activity-logs" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_ActivityLogs", access: "read" }}><ActivityLogs /></ProtectedRoute>} />
                    <Route path="/release-notes" element={<ProtectedRoute allowedRoles={STAFF_ROLES} requiredPermission={{ feature: "Page_ReleaseNotes", access: "read" }}><ReleaseNotes /></ProtectedRoute>} />
                    <Route path="/unauthorized" element={<NoPermissionsAssigned />} />
                    <Route path="*" element={<PageNotFound />} />
                </Routes>
            </Sidebar>
            </SidebarProvider>
        </div>
    );
};

export default Layout;
