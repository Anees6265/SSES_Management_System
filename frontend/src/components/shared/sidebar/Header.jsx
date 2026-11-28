/* eslint-disable react/prop-types */
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowLeft, Menu } from "lucide-react";
import { useSidebar } from "../../../contexts/SidebarContext";

const SIDEBAR_ROOT_PATHS = [
  "/",
  "/dashboard",
  "/attendance-details",
  "/department-management",
  "/student-detail-table",
  "/leave-requests",
  "/student-permission",
  "/task-management",
  "/curriculum-management",
  "/daily-schedule",
  "/placements/dashboard",
  "/placements/drives",
  "/placements/resume-sharing",
  "/placements/internship",
  "/placement-interview-record",
  "/readiness-status",
  "/company-details",
  "/placement-post",
  "/user-management",
  "/settings",
  "/session-management",
  "/support",
  "/release-notes",
  "/subdepartments",
  "/levels"
];

const ROLE_NAMES = new Set([
  "superadmin",
  "super admin",
  "super_admin",
  "admin",
  "administrator",
  "faculty",
  "teacher",
  "hod",
  "head of department",
  "placement_officer",
  "placement officer",
  "student",
]);

const isRoleBadge = (badgeValue) => {
  if (!badgeValue || typeof badgeValue !== "string") return false;
  return ROLE_NAMES.has(badgeValue.trim().toLowerCase());
};

const Header = ({
  title,
  badge,
  subtitle,
  actions = null,
  children,
  breadcrumbs = [],
  bottomRow = null,
  showBack,
  showBackButton,
  onBack,
  onBackClick,
  backPath,
  className = "",
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarContext = useSidebar();
  const openMobileSidebar = sidebarContext?.openMobileSidebar;

  const isSidebarRoot =
    SIDEBAR_ROOT_PATHS.includes(location.pathname) ||
    location.pathname.startsWith("/placements/department");
  const hasBackProp = showBack !== undefined ? showBack : showBackButton;
  const shouldShowBack = hasBackProp !== undefined
    ? Boolean(hasBackProp)
    : !isSidebarRoot;

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (onBackClick) {
      onBackClick();
    } else if (backPath) {
      navigate(backPath);
    } else {
      navigate(-1);
    }
  };

  return (
    <header className={`sticky top-0 z-20 bg-white shadow-xs w-full print:hidden ${className}`}>

      {/* Mobile top bar */}
      <div className="lg:hidden border-b border-gray-200">
        <div className="flex items-center justify-between px-3 py-2.5 gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {shouldShowBack ? (
              <button
                onClick={handleBack}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-gray-200 shadow-xs hover:bg-gray-50 text-gray-600 hover:text-orange-500 transition shrink-0 cursor-pointer"
                title="Go Back"
                aria-label="Go Back"
              >
                <ArrowLeft size={19} />
              </button>
            ) : openMobileSidebar ? (
              <button
                onClick={openMobileSidebar}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-white border border-gray-200 shadow-xs hover:bg-orange-50 text-gray-700 hover:text-orange-500 transition shrink-0 cursor-pointer"
                title="Open Sidebar"
                aria-label="Open Sidebar"
              >
                <Menu size={20} />
              </button>
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-gray-800 truncate">{title}</h1>
                {badge && !isRoleBadge(badge) && (
                  <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-semibold whitespace-nowrap shrink-0">
                    {badge}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-[11px] text-gray-500 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          {/* Mobile Right Actions */}
          {actions && (
            <div className="flex items-center gap-1.5 shrink-0">
              {actions}
            </div>
          )}
        </div>
        {children && (
          <div className="px-3 py-2 border-t border-gray-100 bg-gray-50/50 w-full">
            {children}
          </div>
        )}
      </div>

      {/* Desktop header */}
      <div className="hidden lg:block">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {shouldShowBack && (
              <button
                onClick={handleBack}
                className="group flex items-center gap-2 px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 rounded-lg transition-all duration-200 text-gray-700 hover:text-gray-900 flex-shrink-0 cursor-pointer"
                title="Go Back"
                aria-label="Go Back"
              >
                <ArrowLeft size={18} className="group-hover:-translate-x-0.5 transition-transform" />
                <span className="text-sm font-medium">Back</span>
              </button>
            )}
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-800 truncate">{title}</h1>
                {badge && !isRoleBadge(badge) && (
                  <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md font-medium whitespace-nowrap flex-shrink-0">
                    {badge}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="text-xs text-gray-500 mt-0.5 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2.5 flex-shrink-0">
            {children}
            {actions}
          </div>
        </div>
      </div>

      {/* Bottom Row (e.g. level tabs) */}
      {bottomRow && (
        <div className="px-3 sm:px-4 md:px-6 border-b border-gray-200 bg-white">
          {bottomRow}
        </div>
      )}

    </header>
  );
};

export default Header;
