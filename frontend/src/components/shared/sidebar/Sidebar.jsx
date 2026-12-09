import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { IoSettingsSharp } from "react-icons/io5";
import { MdSupportAgent } from "react-icons/md";
import { FaClipboardList , FaUserGroup, FaBullhorn } from "react-icons/fa6";
import { MdWork, MdDashboard, MdHistory } from "react-icons/md";
import { HiChevronUp, HiChevronDown, HiChevronLeft, HiChevronRight } from "react-icons/hi";
import UserProfile from "../user-profile/UserProfile";
import { usePermissions } from "../../../hooks/usePermissions";
import { useSidebar } from "../../../contexts/SidebarContext";
import { clearAllPersistentFilters } from "../../../hooks/usePersistentFilters";
import logo from "../../../assets/images/logo.png";
import logoo from "../../../assets/images/logo-ssism.png";


const Sidebar = ({ children }) => {
  const location = useLocation();
  const { hasPermission } = usePermissions();


  const isMobile = () => window.innerWidth < 1024;
  const [isOpen, setIsOpen] = useState(() => !isMobile());
  const { isMobileOpen, closeMobileSidebar } = useSidebar();

  const desktopAsideRef = useRef(null);
  const desktopNavRef = useRef(null);
  const mobileAsideRef = useRef(null);
  const mobileNavRef = useRef(null);
  const mainRef = useRef(null);

  // Reset scroll to top of main content when navigating between pages
  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [location.pathname]);

  // Prevent page scroll when mouse is hovering or scrolling over the sidebar
  useEffect(() => {
    const attachWheelTrap = (asideEl, getNavEl) => {
      if (!asideEl) return () => {};

      const handleWheel = (e) => {
        const nav = getNavEl();

        // If nav is not rendered (e.g. collapsed sidebar or closed drawer)
        if (!nav) {
          e.preventDefault();
          return;
        }

        // Check if cursor is over nav
        const isInsideNav = nav.contains(e.target);
        if (!isInsideNav) {
          // Over logo, profile, or other non-nav area of sidebar:
          // Prevent page from scrolling
          e.preventDefault();
          return;
        }

        // Inside nav: check if nav has room to scroll in this direction
        const { scrollTop, scrollHeight, clientHeight } = nav;
        const maxScroll = scrollHeight - clientHeight;

        if (maxScroll <= 0) {
          // Nav content doesn't need to scroll; prevent page from scrolling
          e.preventDefault();
          return;
        }

        // If scrolling down and already at bottom
        if (e.deltaY > 0 && scrollTop >= maxScroll - 1) {
          e.preventDefault();
          return;
        }

        // If scrolling up and already at top
        if (e.deltaY < 0 && scrollTop <= 0) {
          e.preventDefault();
          return;
        }

        // Otherwise, nav can scroll in this direction; stop propagation to page
        e.stopPropagation();
      };

      asideEl.addEventListener("wheel", handleWheel, { passive: false });
      return () => {
        asideEl.removeEventListener("wheel", handleWheel);
      };
    };

    const cleanupDesktop = attachWheelTrap(desktopAsideRef.current, () => desktopNavRef.current);
    const cleanupMobile = attachWheelTrap(mobileAsideRef.current, () => mobileNavRef.current);

    return () => {
      cleanupDesktop();
      cleanupMobile();
    };
  }, [isOpen, isMobileOpen]);

  // Lock body scroll when mobile sidebar drawer is open
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileOpen]);

  const authRole = useSelector((state) => state.auth?.role || state.auth?.user?.role);
  const rawRole = (authRole || localStorage.getItem("role") || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
  const role = rawRole === "cordinator" ? "coordinator" : rawRole;

  // admin/superadmin go to dept selector, faculty goes directly to student list
  const studentProgressPath = (role === "superadmin" || role === "admin")
    ? "/student-detail-table"
    : "/student-detail-table";


  const getActiveMenus = (path) => {
    if (path === "/" || path.startsWith("/attendance-") || path.startsWith("/daily-schedule") || path.startsWith("/feedback")) {
      return ["Dashboard"];
    }
    if (
      path.startsWith("/student") ||
      path.startsWith("/department") ||
      path.startsWith("/subdepartment") ||
      path.startsWith("/leave-requests") ||
      path.startsWith("/show-sublevel-tables") ||
      path.startsWith("/setting/student-profile") ||
      path.startsWith("/task-") ||
      path.startsWith("/curriculum-") ||
      path.startsWith("/levels")
    ) {
      return ["Academics"];
    }
    if (
      path.startsWith("/readiness-status") ||
      path.startsWith("/placement") ||
      path.startsWith("/company-") ||
      path.startsWith("/interview-")
    ) {
      return ["Placements"];
    }
    if (path.startsWith("/user-") || path.startsWith("/roles-")) {
      return ["User Management"];
    }
    return [];
  };


  const [openMenus, setOpenMenus] = useState(() => getActiveMenus(location.pathname));


  useEffect(() => {
    const newMenus = getActiveMenus(location.pathname);
    setOpenMenus(newMenus);
    closeMobileSidebar?.();
  }, [location.pathname]);


  const toggleMenu = (name) => {
    setOpenMenus((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [name]
    );
  };


  const isSubMenuActive = (subPath) => {
    const path = location.pathname;

    if (subPath === "/") return path === "/";
    if (subPath === "/attendance-details") return path === "/attendance-details" || path.startsWith("/attendance-");

    if (subPath === "/admission-process") {
      return (
        path === "/admission-process" ||
        path.startsWith("/admission/") ||
        path.startsWith("/interview-detail/") ||
        path === "/admission-record"
      );
    }

    if (subPath === "/student-detail-table") {
      return (
        path === "/student-detail-table" ||
        path.startsWith("/student-detail-table/") ||
        path.startsWith("/student-profile/") ||
        path.startsWith("/student-level-interviews/") ||
        path.startsWith("/student/leveldata/") ||
        path.startsWith("/student/edit/") ||
        (path.startsWith("/student/") && !path.startsWith("/student/task-board")) ||
        path === "/setting/student-profile"
      );
    }

    if (subPath === "/department-management") {
      return (
        path === "/department-management" ||
        path.startsWith("/department-details/") ||
        path === "/subdepartment-details" ||
        path.startsWith("/subdepartment/") ||
        path.startsWith("/show-sublevel-tables") ||
        path === "/subdepartments" ||
        path.startsWith("/levels")
      );
    }

    if (subPath === "/task-management") {
      return path === "/task-management" || path.startsWith("/student/task-board");
    }

    if (subPath === "/curriculum-management") return path === "/curriculum-management" || path.startsWith("/curriculum-");
    if (subPath === "/daily-schedule") return path === "/daily-schedule" || path.startsWith("/daily-schedule/");

    if (subPath === "/student-permission") return path === "/student-permission";
    if (subPath === "/leave-requests") return path === "/leave-requests" || path.startsWith("/leave-requests");

    // Placements
    if (subPath === "/placements/dashboard") {
      return (
        path === "/placements/dashboard" ||
        path.startsWith("/placements/department")
      );
    }

    if (subPath === "/placements/drives") {
      return path === "/placements/drives" || path.startsWith("/placements/drives");
    }

    if (subPath === "/placements/resume-sharing") {
      return path === "/placements/resume-sharing" || path.startsWith("/placements/resume-sharing");
    }

    if (subPath === "/readiness-status") {
      return (
        path === "/readiness-status" ||
        path.startsWith("/interview-history/") ||
        path.startsWith("/interview-rounds-history/") ||
        path === "/placement-interview-record"
      );
    }

    if (subPath === "/company-details") {
      return (
        path === "/company-details" ||
        path.startsWith("/company-details/") ||
        path.startsWith("/placement/company/")
      );
    }

    if (subPath === "/placement-post") {
      return path === "/placement-post" || path.startsWith("/placement-post/");
    }

    // User Management
    if (subPath === "/user-management") {
      return (
        path === "/user-management" ||
        path.startsWith("/user-management/") ||
        path.startsWith("/user-profile/")
      );
    }

    if (subPath === "/roles-permissions") {
      return (
        path === "/roles-permissions" ||
        path.startsWith("/roles-permissions/") ||
        path === "/roles-and-permissions" ||
        path === "/user-permission"
      );
    }

    return path === subPath || path.startsWith(subPath + "/");
  };


  const menuItems = [
    {
      name: "Dashboard",
      icon: <MdDashboard />,
      permission: "Page_Dashboard",
      subMenu: [
        { name: "Dashboard", path: "/", permission: "Page_Dashboard" },
        { name: "Daily Schedule", path: "/daily-schedule", permission: "Page_DailySchedule" },
        ...(role === "superadmin"
          ? [{ name: "Feedback", path: "/feedback", permission: "Page_Feedback" }]
          : []),
        // { name: "Attendance Details", path: "/attendance-details", permission: "Page_AttendanceDetails" },
      ],
    },
    {
      name: "Academics",
      icon: <FaClipboardList />,
      permission: "Page_AdmittedStudents",
      subMenu: [
        { name: "Department", path: "/department-management", permission: "Page_Department" },
        { name: "Student Progress", path: "/student-detail-table", permission: "Page_AdmittedStudents" },
        { name: "Leave Requests", path: "/leave-requests", permission: "Page_LeaveRequests" },
        { name: "Dummy & Dropped", path: "/student-permission", permission: "Page_DummyStudents" },
        { name: "Task Management", path: "/task-management", permission: "Page_TaskManagement" },
        { name: "Curriculum Management", path: "/curriculum-management", permission: "Page_CurriculumManagement" },
      ],
    },
    {
      name: "Placements",
      icon: <MdWork />,
      permission: "Page_Placement",
      subMenu: [
        ...(role === "superadmin" || role === "admin" || role === "hod" || role === "faculty" || role === "placement_officer" || role === "coordinator"
          ? [
              { name: "Dashboard", path: "/placements/dashboard", permission: "Page_PlacementDashboard" },
              { name: "Placement Drives", path: "/placements/drives", permission: "Page_PlacementDrives" },
              { name: "Resume Sharing", path: "/placements/resume-sharing", permission: "Page_ResumeSharing" }
            ]
          : []),
        { name: "Placement Candidates", path: "/readiness-status", permission: "Page_PlacementCandidates" },
        { name: "Internship", path: "/placements/internship", permission: "Page_Placement" },
        { name: "Company Details", path: "/company-details", permission: "Page_CompanyDetails" },
        { name: "Placement Post", path: "/placement-post", permission: "Page_PlacedStudents" },
      ],
    },
    {
      name: "User Management",
      icon: <FaUserGroup />,
      permission: "Page_UserManagement",
      subMenu: [
        { name: "Users", path: "/user-management", permission: "Page_UserManagement" },
        { name: "Roles & Permissions", path: "/roles-permissions", permission: "Page_UserManagement" },
      ],
    },
  ];


  const systemDirectLinks = [
    { name: "Activity Logs", path: "/activity-logs", icon: <MdHistory />, permission: "Page_ActivityLogs" },
    { name: "Release Notes", path: "/release-notes", icon: <FaBullhorn />, permission: "Page_ReleaseNotes" },
    { name: "Settings", path: "/settings", icon: <IoSettingsSharp />, permission: "Page_Settings" },
    { name: "Sessions", path: "/session-management", icon: <MdDashboard />, permission: "Page_SessionManagement" },
    { name: "Support", path: "/support", icon: <MdSupportAgent />, permission: "Page_Support" },
  ];


  const showAll = role === "superadmin" || role === "admin";
  const hasSubMenuPermission = (subItem) => {
    if (subItem.permission === "Page_DailySchedule") {
      return role === "superadmin" || hasPermission("Page_DailySchedule", "read");
    }
    return showAll || hasPermission(subItem.permission, "read");
  };
  const displayedMenuItems = menuItems.filter((item) => {
    if (showAll) return true;
    if (hasPermission(item.permission, "read")) return true;
    return item.name === "Dashboard" && item.subMenu.some((subItem) => hasSubMenuPermission(subItem));
  });

  const handleNavClick = (targetPath) => {
    const isCurrentSection = isSubMenuActive(targetPath);
    const isExactSamePath = location.pathname === targetPath;

    // Clear persistent filters if changing to a different tab, or clicking the current tab again
    if (!isCurrentSection || isExactSamePath) {
      clearAllPersistentFilters();
    }
  };

  const NavContent = ({ onClose, navRef, collapsed = false }) => (
    <>
      <nav 
        ref={navRef}
        className={`flex flex-col gap-1 py-2 overflow-y-auto overscroll-contain custom-scrollbar ${
          collapsed
            ? "px-1.5 h-[calc(100vh-176px)] items-center"
            : "px-2 h-[calc(100vh-180px)]"
        }`}
        style={{ overscrollBehavior: 'contain' }}
      >
        {displayedMenuItems.map((item, idx) => {
          const filteredSubMenu = item.subMenu.filter(hasSubMenuPermission);

          if (filteredSubMenu.length === 0) return null;

          const isOpenMenu = openMenus.includes(item.name);
          const isSectionActive = filteredSubMenu.some(sub => isSubMenuActive(sub.path));

          if (collapsed) {
            return (
              <button
                key={idx}
                type="button"
                title={item.name}
                aria-label={item.name}
                onClick={() => {
                  setOpenMenus([item.name]);
                  setIsOpen(true);
                }}
                className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center text-base transition cursor-pointer mb-0.5 ${
                  isSectionActive
                    ? "bg-orange-100 text-orange-600 shadow-2xs"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                {item.icon}
              </button>
            );
          }

          return (
            <div key={idx} className="mb-1">
              <div
                onClick={() => toggleMenu(item.name)}
                className={`flex items-center justify-between px-2.5 py-2.5 rounded-lg cursor-pointer transition ${
                  isSectionActive
                    ? "bg-orange-50 text-orange-600 font-semibold"
                    : isOpenMenu
                    ? "bg-gray-100 text-gray-800 font-medium"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <div className="flex items-center gap-3 text-[15px]">
                  {item.icon}
                  {item.name}
                </div>
                {isOpenMenu ? <HiChevronUp size={16} /> : <HiChevronDown size={16} />}
              </div>

              {isOpenMenu && (
                <div className="mt-1 space-y-0.5">
                  {filteredSubMenu.map((sub, i) => {
                    const active = isSubMenuActive(sub.path);
                    return (
                      <Link
                        key={i}
                        to={sub.path}
                        onClick={() => {
                          handleNavClick(sub.path);
                          if (onClose) onClose();
                        }}
                        className={`block ml-6 px-3 py-2 text-sm rounded-r-md transition border-l-2 ${
                          active
                            ? "bg-orange-50 text-orange-600 font-bold border-orange-500 shadow-2xs"
                            : "text-gray-600 hover:text-gray-900 hover:bg-gray-100 border-gray-300"
                        }`}
                      >
                        {sub.name}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {collapsed ? (
          <div className="w-8 my-1.5 border-t border-gray-200 shrink-0" />
        ) : (
          <p className="text-xs text-gray-400 px-3 mt-4 mb-2">SYSTEM</p>
        )}
        {systemDirectLinks
          .filter(item => item.path === "/release-notes" || showAll || (item.path === "/activity-logs" && role === "hod") || hasPermission(item.permission, 'read'))
          .map((item, idx) => {
            const active = location.pathname === item.path ||
              location.pathname.startsWith(item.path + "/") ||
              (item.path === "/session-management" && location.pathname.startsWith("/session"));

            if (collapsed) {
              return (
                <Link
                  key={idx}
                  to={item.path}
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => handleNavClick(item.path)}
                  className={`w-8 h-8 shrink-0 rounded-xl flex items-center justify-center text-base transition mb-0.5 ${
                    active
                      ? "bg-orange-100 text-orange-600 shadow-2xs"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                  }`}
                >
                  {item.icon}
                </Link>
              );
            }

            return (
              <Link
                key={idx}
                to={item.path}
                onClick={() => {
                  handleNavClick(item.path);
                  if (onClose) onClose();
                }}
                className={`flex items-center gap-3 px-2.5 py-2.5 rounded-lg text-[15px] transition mb-1 ${
                  active ? "bg-orange-100 text-orange-600 font-bold shadow-2xs" : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {item.icon}
                {item.name}
              </Link>
            );
          })}
      </nav>


      <div className="absolute bottom-0 left-0 right-0 border-t bg-gray-50">
        <UserProfile collapsed={collapsed} />
      </div>
    </>
  );


  return (
    <>
      {/* ── MOBILE OVERLAY DRAWER WITH SMOOTH SLIDE ANIMATION ── */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-all duration-300 ${
          isMobileOpen ? "pointer-events-auto visible" : "pointer-events-none invisible"
        }`}
      >
        {/* Backdrop with smooth fade in/out */}
        <div
          className={`absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ease-in-out ${
            isMobileOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={closeMobileSidebar}
        />

        {/* Drawer with smooth slide from left */}
        <aside
          ref={mobileAsideRef}
          className={`relative z-50 w-64 max-w-[85vw] h-full bg-white shadow-2xl border-r border-gray-200 flex flex-col transition-transform duration-300 ease-out transform overscroll-contain ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          style={{ overscrollBehavior: 'contain' }}
        >
          <div className="flex items-center justify-between px-4 py-5">
            <img src={logo} alt="Logo" className="h-16 w-auto" />
            <button 
              onClick={closeMobileSidebar} 
              className="text-gray-500 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition cursor-pointer"
              aria-label="Close Sidebar"
            >
              <HiChevronLeft size={22} />
            </button>
          </div>
          <NavContent onClose={closeMobileSidebar} navRef={mobileNavRef} />
        </aside>
      </div>


      {/* ── DESKTOP SIDEBAR ── */}
      <div className="hidden lg:flex">
        <aside
          ref={desktopAsideRef}
          className={`fixed top-0 left-0 z-30 h-screen transition-all duration-300 bg-white border-r border-gray-200 overscroll-contain ${
            isOpen ? "w-64" : "w-16"
          }`}
          style={{ overscrollBehavior: 'contain' }}
        >
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? "Collapse Sidebar" : "Expand Sidebar"}
            className="absolute top-16 -right-4 transform -translate-y-1/2 w-8 h-8 bg-white text-gray-600 hover:text-orange-600 hover:border-orange-300 rounded-full shadow-sm hover:shadow-md border border-gray-200 transition-all duration-200 flex items-center justify-center z-10 cursor-pointer"
          >
            {isOpen ? <HiChevronLeft size={18} /> : <HiChevronRight size={18} />}
          </button>


          <div className={`flex items-center gap-3 py-5 ${isOpen ? "px-4" : "px-2 justify-center"}`}>
            {isOpen ? (
              <img src={logo} alt="Logo" className="h-20 w-auto" />
            ) : (
              <img src={logoo} alt="Logo" className="h-11 w-auto object-contain" />
            )}
          </div>


          <NavContent onClose={null} navRef={desktopNavRef} collapsed={!isOpen} />
        </aside>
      </div>


      {/* ── MAIN CONTENT ── */}
      <main
        ref={mainRef}
        className={`bg-[#F8F7F5] h-screen overflow-y-auto overflow-x-hidden transition-all duration-300 overscroll-contain ${
          isOpen ? "lg:ml-64" : "lg:ml-16"
        }`}
        style={{ overscrollBehavior: 'contain' }}
      >
        {children}
      </main>
    </>
  );
};




export default Sidebar;
