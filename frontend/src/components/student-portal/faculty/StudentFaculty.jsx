import { useState, useMemo } from "react";
import {
  Mail, Phone, Users, ShieldCheck,
  Building, GraduationCap, Crown, Briefcase, Award,
  Search, X
} from "lucide-react";
import { useGetFacultiesQuery } from "../../../redux/api/studentApi";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import { getFacultyCategory } from "../../../utils/facultyHelpers";

export { getFacultyCategory };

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

const FILTER_META = {
  leadership: { label: "Leadership", icon: Crown, pillCls: "bg-orange-50/80 border-orange-100 text-orange-700", iconCls: "text-orange-500" },
  superadmin: { label: "Admin", icon: ShieldCheck, pillCls: "bg-orange-50/80 border-orange-100 text-orange-700", iconCls: "text-orange-500" },
  hod: { label: "HOD", icon: Building, pillCls: "bg-amber-50/80 border-amber-100 text-amber-700", iconCls: "text-amber-500" },
  faculty: { label: "Faculty", icon: GraduationCap, pillCls: "bg-gray-100/80 border-gray-200 text-gray-700", iconCls: "text-gray-600" },
  placement: { label: "Placement", icon: Briefcase, pillCls: "bg-emerald-50/80 border-emerald-100 text-emerald-700", iconCls: "text-emerald-500" },
  coordinator: { label: "Coordinator", icon: Award, pillCls: "bg-gray-100/80 border-gray-200 text-gray-700", iconCls: "text-gray-600" },
};

export default function StudentFaculty() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const { data: facultiesRes, isLoading } = useGetFacultiesQuery();
  const faculties = useMemo(() => facultiesRes?.data || [], [facultiesRes]);

  const counts = useMemo(() => {
    const map = {};
    faculties.forEach((f) => {
      const key = getFacultyCategory(f).key;
      map[key] = (map[key] || 0) + 1;
    });
    return map;
  }, [faculties]);

  const availableCategories = useMemo(
    () => Object.keys(FILTER_META).filter((k) => (counts[k] || 0) > 0),
    [counts]
  );

  const filteredFaculties = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faculties.filter((fac) => {
      const catKey = getFacultyCategory(fac).key;
      if (roleFilter !== "all" && catKey !== roleFilter) return false;
      if (!q) return true;
      return (
        fac.name?.toLowerCase().includes(q) ||
        fac.position?.toLowerCase().includes(q) ||
        fac.email?.toLowerCase().includes(q) ||
        getFacultyCategory(fac).badgeLabel?.toLowerCase().includes(q)
      );
    });
  }, [faculties, roleFilter, search]);

  if (isLoading) {
    return <Loader page />;
  }

  return (
    <div className="max-w-[1600px] mx-auto w-full space-y-3.5 sm:space-y-4 pb-4 sm:pb-6">
      {/* ── Compact Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1 sm:h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="p-3.5 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-xl font-black text-gray-900 tracking-tight truncate">
                My Faculty
              </h1>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
                {faculties.length}
              </span>
            </div>
          </div>

          {/* Compact Stat Pills */}
          {availableCategories.length > 0 && (
            <div className="flex overflow-x-auto pb-0.5 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 sm:flex-wrap gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setRoleFilter("all")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  roleFilter === "all"
                    ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                    : "bg-orange-50/80 border-orange-100 text-orange-700 hover:border-orange-300"
                }`}
              >
                <span>All ({faculties.length})</span>
              </button>

              {availableCategories.map((key) => {
                const meta = FILTER_META[key];
                const Icon = meta.icon;
                const active = roleFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRoleFilter(active ? "all" : key)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      active
                        ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                        : `${meta.pillCls} hover:border-orange-300`
                    }`}
                  >
                    <Icon size={12} className={`shrink-0 ${active ? "text-white" : meta.iconCls}`} />
                    <span>
                      {counts[key]} {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Search Bar (only shown when list is populated) ── */}
      {faculties.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl p-2.5 sm:p-3 shadow-xs flex items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-full sm:max-w-md min-w-0">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search faculty..."
              className="w-full h-9 sm:h-10 pl-9 pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white transition placeholder:text-gray-400 font-medium text-gray-800"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-full hover:bg-gray-100 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <span className="text-[11px] sm:text-xs font-semibold text-gray-400 shrink-0 pr-1">
            {filteredFaculties.length}/{faculties.length}
          </span>
        </div>
      )}

      {/* ── Faculty Directory Grid ── */}
      {faculties.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No faculty found"
          subtitle="No faculty members are assigned to your department yet."
        />
      ) : filteredFaculties.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching faculty"
          subtitle="Try clearing your search or filter."
          actionText="Reset"
          onAction={() => {
            setSearch("");
            setRoleFilter("all");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {filteredFaculties.map((fac) => {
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
                    ? "border-orange-200/90 ring-1 ring-orange-100"
                    : "border-gray-200/80"
                } rounded-2xl shadow-xs hover:border-orange-300 hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col p-3.5 sm:p-4 group justify-between relative min-w-0`}
              >
                {(isLeadership || isSuperAdmin) && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-orange-500 to-amber-500" />
                )}

                <div>
                  {/* Photo & Identity */}
                  <div className="flex items-start gap-3">
                    {fac.profileImage ? (
                      <img
                        src={fac.profileImage}
                        alt={fac.name}
                        className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl object-cover border-2 border-gray-100 shrink-0 shadow-2xs"
                      />
                    ) : (
                      <div
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br ${gradientClass} text-white flex items-center justify-center text-sm sm:text-base font-black shrink-0 shadow-2xs`}
                      >
                        {initials}
                      </div>
                    )}

                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3
                          className="text-xs sm:text-sm font-bold text-gray-900 truncate group-hover:text-orange-600 transition-colors"
                          title={fac.name}
                        >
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
                        <span
                          className={`inline-block text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cat.color}`}
                        >
                          {cat.badgeLabel}
                        </span>
                        <span className="text-[10px] font-semibold text-gray-500 bg-gray-100/80 px-2 py-0.5 rounded-full truncate max-w-[140px]">
                          {cat.scopeLabel}
                        </span>
                      </div>

                      {fac.position && (
                        <p className="text-[11px] text-gray-500 truncate font-medium">
                          {fac.position}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Contact Info */}
                  {(fac.email || fac.mobileNo) && (
                    <div className="mt-3 pt-2.5 border-t border-gray-100 space-y-1.5 text-xs">
                      {fac.email && (
                        <a
                          href={`mailto:${fac.email}`}
                          className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors min-w-0"
                          title={fac.email}
                        >
                          <Mail className="text-gray-400 shrink-0" size={13} />
                          <span className="font-medium truncate">{fac.email}</span>
                        </a>
                      )}
                      {fac.mobileNo && (
                        <a
                          href={`tel:${fac.mobileNo}`}
                          className="flex items-center gap-2 text-gray-600 hover:text-orange-600 transition-colors"
                        >
                          <Phone className="text-gray-400 shrink-0" size={13} />
                          <span className="font-medium">{fac.mobileNo}</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {/* Quick Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-3 mt-3 border-t border-gray-100/80">
                  {fac.email ? (
                    <a
                      href={`mailto:${fac.email}`}
                      className="h-9 sm:h-8 px-2 bg-gray-50 hover:bg-orange-50 hover:text-orange-600 text-gray-700 rounded-xl text-[11px] font-bold border border-gray-100 flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                    >
                      <Mail size={12} />
                      <span>Email</span>
                    </a>
                  ) : (
                    <span className="h-9 sm:h-8 px-2 bg-gray-50 text-gray-400 opacity-60 rounded-xl text-[11px] border border-gray-100 flex items-center justify-center">
                      No Email
                    </span>
                  )}

                  {fac.mobileNo ? (
                    <a
                      href={`tel:${fac.mobileNo}`}
                      className="h-9 sm:h-8 px-2 bg-gray-50 hover:bg-emerald-50 hover:text-emerald-700 text-gray-700 rounded-xl text-[11px] font-bold border border-gray-100 flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
                    >
                      <Phone size={12} />
                      <span>Call</span>
                    </a>
                  ) : (
                    <span className="h-9 sm:h-8 px-2 bg-gray-50 text-gray-400 opacity-60 rounded-xl text-[11px] border border-gray-100 flex items-center justify-center">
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
