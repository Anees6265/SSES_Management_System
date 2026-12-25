import {
  Mail, Phone, Users, ShieldCheck,
  Building, GraduationCap, Crown, Briefcase, Award
} from "lucide-react";
import { useGetFacultiesQuery } from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import { getFacultyCategory } from "../../../utils/facultyHelpers";

export { getFacultyCategory };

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
    <div className="space-y-3 sm:space-y-5 pb-6 sm:pb-10">

      {/* ── Compact Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="px-3.5 py-3 sm:p-5">
          
          {/* Top Row: Title */}
          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h2 className="text-base sm:text-lg font-black sm:font-bold text-gray-900 truncate">My Faculty & Mentors</h2>
                <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0 tabular-nums">
                  {faculties.length}
                </span>
              </div>
              <p className="hidden sm:block text-xs text-gray-400 mt-0.5">
                College leadership, department faculties, coordinators and placement officers
              </p>
            </div>
          </div>

          {/* Stat Pills (Single horizontal swipe strip on mobile, wrapped on desktop) */}
          <div className="mt-2.5 sm:mt-3.5 pt-2.5 sm:pt-3 border-t border-gray-100/80">
            <div className="flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2.5 -mx-3.5 px-3.5 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap sm:overflow-visible items-center">
              <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 whitespace-nowrap shrink-0">
                <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-orange-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-orange-700 tabular-nums">{faculties.length} Total<span className="hidden sm:inline"> Members</span></span>
              </div>

              {leadershipCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 whitespace-nowrap shrink-0">
                  <Crown size={12} className="text-orange-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-orange-700 tabular-nums">{leadershipCount} Leadership<span className="hidden sm:inline"> (CEO / Chairman)</span></span>
                </div>
              )}

              {superadminCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-orange-50/80 border border-orange-100 whitespace-nowrap shrink-0">
                  <ShieldCheck size={12} className="text-orange-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-orange-700 tabular-nums">{superadminCount} Super Admin</span>
                </div>
              )}

              {hodCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-amber-50/80 border border-amber-100 whitespace-nowrap shrink-0">
                  <Building size={12} className="text-amber-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-amber-700 tabular-nums">{hodCount} HOD</span>
                </div>
              )}

              {facultyCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-gray-100/80 border border-gray-200 whitespace-nowrap shrink-0">
                  <GraduationCap size={12} className="text-gray-600 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-gray-700 tabular-nums">{facultyCount} Faculties</span>
                </div>
              )}

              {placementCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100 whitespace-nowrap shrink-0">
                  <Briefcase size={12} className="text-emerald-500 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-emerald-700 tabular-nums">{placementCount} Placement<span className="hidden sm:inline"> Officer</span></span>
                </div>
              )}

              {coordinatorCount > 0 && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 sm:py-1.5 rounded-xl bg-gray-100/80 border border-gray-200 whitespace-nowrap shrink-0">
                  <Award size={12} className="text-gray-600 shrink-0" />
                  <span className="text-[11px] sm:text-xs font-bold text-gray-700 tabular-nums">{coordinatorCount} Coordinator</span>
                </div>
              )}
            </div>

            {/* Progress Bar (Desktop only) */}
            <div className="hidden sm:block w-full bg-gray-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-5">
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
                className={`min-w-0 bg-white border ${
                  isLeadership || isSuperAdmin
                    ? "border-orange-200/90 shadow-xs ring-1 ring-orange-100"
                    : "border-gray-200/80 shadow-xs"
                } rounded-2xl hover:border-orange-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col p-3.5 sm:p-5 group justify-between relative`}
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
                        <h3 className="text-[13px] sm:text-sm font-bold text-gray-900 leading-snug break-words sm:truncate group-hover:text-orange-600 transition-colors">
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
                        <span className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border whitespace-nowrap ${cat.color}`}>
                          {cat.badgeLabel}
                        </span>
                        <span className="text-[10px] font-semibold text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-full max-w-full truncate">
                          {cat.scopeLabel}
                        </span>
                      </div>

                      {fac.position && (
                        <p className="text-[11px] sm:text-xs text-gray-600 leading-snug break-words sm:truncate pt-0.5 font-medium">
                          {fac.position}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contact Details (Interactive with tel: and mailto: on mobile) */}
                  <div className="mt-3 pt-2.5 sm:mt-3.5 sm:pt-3 border-t border-gray-100 space-y-2 text-xs">
                    {fac.email ? (
                      <a
                        href={`mailto:${fac.email}`}
                        className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors min-w-0 group/link"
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
                        className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors group/phone tabular-nums"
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
                      className="min-h-[38px] sm:min-h-0 py-1.5 px-2 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 active:scale-95 text-gray-700 rounded-xl text-xs sm:text-[11px] font-bold text-center border border-gray-100 flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Mail size={13} className="shrink-0" />
                      <span>Email</span>
                    </a>
                  ) : (
                    <span className="min-h-[38px] sm:min-h-0 py-1.5 px-2 bg-gray-50 text-gray-400 rounded-xl text-[11px] text-center border border-gray-100 flex items-center justify-center">
                      No Email
                    </span>
                  )}

                  {fac.mobileNo ? (
                    <a
                      href={`tel:${fac.mobileNo}`}
                      className="min-h-[38px] sm:min-h-0 py-1.5 px-2 bg-gray-50 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95 text-gray-700 rounded-xl text-xs sm:text-[11px] font-bold text-center border border-gray-100 flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Phone size={13} className="shrink-0" />
                      <span>Call</span>
                    </a>
                  ) : (
                    <span className="min-h-[38px] sm:min-h-0 py-1.5 px-2 bg-gray-50 text-gray-400 rounded-xl text-[11px] text-center border border-gray-100 flex items-center justify-center">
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
