import {
  Mail, Phone, Users, ShieldCheck,
  Building, GraduationCap, Crown, Briefcase, Award
} from "lucide-react";
import { useGetFacultiesQuery } from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";

// Helper to categorize faculty and staff roles with dedicated branding
export const getFacultyCategory = (fac) => {
  const pos = (fac.position || "").toLowerCase();
  const role = (fac.role || "").toLowerCase();

  if (pos.includes("chairman") || role === "chairman") {
    return {
      key: "leadership",
      roleKey: "chairman",
      label: "Chairman",
      badgeLabel: "CHAIRMAN",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: "College Leadership"
    };
  }
  if (pos.includes("ceo") || role === "ceo") {
    return {
      key: "leadership",
      roleKey: "ceo",
      label: "Chief Executive Officer (CEO)",
      badgeLabel: "CEO",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: "College Leadership"
    };
  }
  if (role === "superadmin") {
    return {
      key: "superadmin",
      roleKey: "superadmin",
      label: fac.position || "Super Administrator",
      badgeLabel: "SUPER ADMIN",
      color: "bg-orange-50 text-orange-700 border-orange-200/80",
      accentBg: "from-orange-500 to-amber-500",
      scopeLabel: fac.departmentId?.name ? `${fac.departmentId.name} Department` : "Central Administration / ITEG"
    };
  }
  if (role === "hod" || pos.includes("head of department") || pos.includes("hod")) {
    return {
      key: "hod",
      roleKey: "hod",
      label: "Head of Department (HOD)",
      badgeLabel: "HOD",
      color: "bg-amber-50 text-amber-700 border-amber-200/80",
      accentBg: "from-amber-500 to-orange-500",
      scopeLabel: fac.departmentId?.name ? `${fac.departmentId.name} Department` : "Department Head"
    };
  }
  if (role === "coordinator" || role === "cordinator" || pos.includes("coordinator")) {
    return {
      key: "coordinator",
      roleKey: "coordinator",
      label: "Academic Coordinator",
      badgeLabel: "COORDINATOR",
      color: "bg-gray-100 text-gray-700 border-gray-200/90",
      accentBg: "from-orange-400 to-amber-500",
      scopeLabel: fac.departmentId?.name ? `${fac.departmentId.name} Department` : "Academic Coordinator"
    };
  }
  if (role === "placement_officer" || pos.includes("placement")) {
    return {
      key: "placement",
      roleKey: "placement_officer",
      label: "Placement Officer",
      badgeLabel: "PLACEMENT OFFICER",
      color: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
      accentBg: "from-emerald-500 to-emerald-600",
      scopeLabel: "Training & Placement Cell"
    };
  }
  return {
    key: "faculty",
    roleKey: "faculty",
    label: fac.position || "Faculty Member",
    badgeLabel: "FACULTY",
    color: "bg-gray-100 text-gray-700 border-gray-200/90",
    accentBg: "from-orange-500 to-amber-500",
    scopeLabel: fac.departmentId?.name ? `${fac.departmentId.name} Department` : "Department Faculty"
  };
};

// Helper to generate a background gradient based on faculty name
const getAvatarGradient = (name = "") => {
  const safeName = name || "";
  const charCodeSum = safeName.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const gradients = [
    "from-orange-500 to-amber-500",
    "from-amber-500 to-orange-600",
    "from-slate-700 to-slate-800",
    "from-orange-400 to-amber-400",
  ];
  return gradients[charCodeSum % gradients.length];
};

export default function StudentFaculty() {
  const { data: facultiesRes, isLoading } = useGetFacultiesQuery();

  const faculties = facultiesRes?.data || [];

  // Metrics
  const leadershipCount = faculties.filter(f => getFacultyCategory(f).key === "leadership").length;
  const superadminCount = faculties.filter(f => getFacultyCategory(f).key === "superadmin").length;
  const hodCount = faculties.filter(f => getFacultyCategory(f).key === "hod").length;
  const coordinatorCount = faculties.filter(f => getFacultyCategory(f).key === "coordinator").length;
  const placementCount = faculties.filter(f => getFacultyCategory(f).key === "placement").length;
  const facultyCount = faculties.filter(f => {
    const cat = getFacultyCategory(f);
    return cat.key === "faculty" || (f.role === "superadmin" && (f.position || "").toLowerCase().includes("professor"));
  }).length;

  if (isLoading) {
    return <Loader page />;
  }

  return (
    <div className="space-y-4 sm:space-y-5 pb-10">

      {/* ── Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="p-3.5 sm:p-5">
          
          {/* Top Row: Title */}
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">My Faculty & Mentors</h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100">
                  {faculties.length}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                College leadership, department faculties, coordinators and placement officers
              </p>
            </div>
          </div>

          {/* Stat Pills */}
          <div className="mt-3.5 pt-3 border-t border-gray-100/80">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100">
                <div className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">{faculties.length} Total Members</span>
              </div>

              {leadershipCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100">
                  <Crown size={13} className="text-orange-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">{leadershipCount} Leadership (CEO / Chairman)</span>
                </div>
              )}

              {superadminCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100">
                  <ShieldCheck size={13} className="text-orange-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">{superadminCount} Super Admin</span>
                </div>
              )}

              {hodCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100">
                  <Building size={13} className="text-amber-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-amber-700 truncate">{hodCount} HOD</span>
                </div>
              )}

              {facultyCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gray-100/80 border border-gray-200">
                  <GraduationCap size={13} className="text-gray-600 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-gray-700 truncate">{facultyCount} Faculties</span>
                </div>
              )}

              {placementCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100">
                  <Briefcase size={13} className="text-emerald-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">{placementCount} Placement Officer</span>
                </div>
              )}

              {coordinatorCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-gray-100/80 border border-gray-200">
                  <Award size={13} className="text-gray-600 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-gray-700 truncate">{coordinatorCount} Coordinator</span>
                </div>
              )}
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
              <div 
                className="h-1.5 rounded-full bg-gradient-to-r from-orange-400 to-orange-500 transition-all duration-500" 
                style={{ width: `${faculties.length > 0 ? 100 : 0}%` }} 
              />
            </div>
          </div>

        </div>
      </div>

      {/* ── Faculty Directory Grid ── */}
      {faculties.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No Faculty or Staff Found"
          subtitle="No faculty members or leaders are assigned to your department yet."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {faculties.map((fac) => {
            const cat = getFacultyCategory(fac);
            const initials = (fac.name || "")
              .split(" ")
              .map((n) => n[0] || "")
              .join("")
              .slice(0, 2)
              .toUpperCase();

            const gradientClass = getAvatarGradient(fac.name);
            const isLeadership = cat.key === "leadership";
            const isSuperAdmin = cat.key === "superadmin";

            return (
              <div
                key={fac._id}
                className={`bg-white border ${
                  isLeadership || isSuperAdmin
                    ? "border-orange-200/90 shadow-xs ring-1 ring-orange-100"
                    : "border-gray-200/80 shadow-xs"
                } rounded-2xl hover:border-orange-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col p-4 sm:p-5 group justify-between relative`}
              >
                {/* Top Subtle Accent Strip for Leadership & Super Admin */}
                {(isLeadership || isSuperAdmin) && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-amber-500" />
                )}

                <div>
                  {/* Photo & Identity */}
                  <div className="flex items-start gap-3 sm:gap-3.5">
                    {fac.profileImage ? (
                      <img
                        src={fac.profileImage}
                        alt={fac.name}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-gray-100 shrink-0 shadow-2xs"
                      />
                    ) : (
                      <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br ${gradientClass} text-white flex items-center justify-center text-base sm:text-lg font-black shrink-0 shadow-2xs`}>
                        {initials}
                      </div>
                    )}

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs sm:text-sm font-bold text-gray-900 truncate group-hover:text-orange-600 transition-colors">
                          {fac.name}
                        </h3>
                        {isLeadership && (
                          <Crown size={13} className="text-amber-500 shrink-0" title="College Leadership" />
                        )}
                        {isSuperAdmin && (
                          <ShieldCheck size={13} className="text-orange-500 shrink-0" title="Super Administrator" />
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cat.color}`}>
                          {cat.badgeLabel}
                        </span>
                        <span className="text-[10px] font-semibold text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-full truncate">
                          {cat.scopeLabel}
                        </span>
                      </div>

                      {fac.position && (
                        <p className="text-[11px] sm:text-xs text-gray-600 truncate pt-0.5 font-medium">
                          {fac.position}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contact Details (Interactive with tel: and mailto: on mobile) */}
                  <div className="mt-3.5 pt-3 border-t border-gray-100 space-y-2 text-xs">
                    {fac.email ? (
                      <a
                        href={`mailto:${fac.email}`}
                        className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors truncate group/link"
                        title={fac.email}
                      >
                        <Mail className="text-gray-400 group-hover/link:text-orange-500 shrink-0" size={14} />
                        <span className="font-semibold truncate">{fac.email}</span>
                      </a>
                    ) : (
                      <div className="flex items-center gap-2 text-gray-400">
                        <Mail size={14} className="shrink-0" />
                        <span className="text-[11px]">—</span>
                      </div>
                    )}

                    {fac.mobileNo ? (
                      <a
                        href={`tel:${fac.mobileNo}`}
                        className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors group/phone"
                      >
                        <Phone className="text-gray-400 group-hover/phone:text-orange-500 shrink-0" size={14} />
                        <span className="font-semibold">{fac.mobileNo}</span>
                      </a>
                    ) : (
                      <div className="flex items-center gap-2 text-gray-400">
                        <Phone size={14} className="shrink-0" />
                        <span className="text-[11px]">—</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-gray-100/80">
                  {fac.email ? (
                    <a
                      href={`mailto:${fac.email}`}
                      className="py-1.5 px-2 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 text-gray-700 rounded-xl text-[11px] font-bold text-center border border-gray-100 flex items-center justify-center gap-1 transition-all"
                    >
                      <Mail size={12} />
                      <span>Email</span>
                    </a>
                  ) : (
                    <span className="py-1.5 px-2 bg-gray-50 text-gray-400 rounded-xl text-[11px] text-center border border-gray-100">
                      No Email
                    </span>
                  )}

                  {fac.mobileNo ? (
                    <a
                      href={`tel:${fac.mobileNo}`}
                      className="py-1.5 px-2 bg-gray-50 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 rounded-xl text-[11px] font-bold text-center border border-gray-100 flex items-center justify-center gap-1 transition-all"
                    >
                      <Phone size={12} />
                      <span>Call</span>
                    </a>
                  ) : (
                    <span className="py-1.5 px-2 bg-gray-50 text-gray-400 rounded-xl text-[11px] text-center border border-gray-100">
                      No Phone
                    </span>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
