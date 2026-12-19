/* eslint-disable react/prop-types */
import { Briefcase, Building2, Calendar, IndianRupee, Layers, MapPin } from "lucide-react";
import {
  formatInternshipCompensation,
  formatInternshipDate,
  getNormalizedInternshipHistory,
} from "../../utils/internshipHistory";

const STATUS_BADGE = {
  Ongoing: "bg-sky-50 text-sky-700 border-sky-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Converted to Placed": "bg-violet-50 text-violet-700 border-violet-200",
};

/**
 * Displays a student's ongoing & completed internship history cards.
 * Renders nothing when the student has no recorded internships.
 */
const InternshipHistorySection = ({
  student,
  secondaryStudent = null,
  title = "Internship History",
  subtitle = "Recorded industry internships & completion timeline",
  className = "",
}) => {
  const internships = getNormalizedInternshipHistory(student, secondaryStudent);
  if (internships.length === 0) return null;

  return (
    <div className={`bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden ${className}`}>
      <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-orange-50/30">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 flex items-center justify-center shrink-0">
            <Briefcase size={16} />
          </div>
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">{title}</h3>
            <p className="text-[10px] sm:text-xs text-slate-400 truncate">{subtitle}</p>
          </div>
        </div>
        <span className="text-[10px] sm:text-xs font-bold px-2.5 py-1 rounded-full bg-orange-50 text-orange-700 border border-orange-200 shrink-0">
          {internships.length} {internships.length === 1 ? "Internship" : "Internships"}
        </span>
      </div>

      <div className="p-3.5 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {internships.map((item, idx) => {
          const status = item.status || "Completed";
          const badgeClass = STATUS_BADGE[status] || STATUS_BADGE.Completed;
          const levelText = [item.fromLevelName, item.fromSubLevelName].filter(Boolean).join(" · ");
          const startLabel = formatInternshipDate(item.startDate || item.markedAt);
          const endLabel =
            status === "Ongoing"
              ? item.endDate
                ? `${formatInternshipDate(item.endDate)} (Expected)`
                : "Ongoing"
              : formatInternshipDate(item.endDate || item.revertedAt);

          return (
            <div
              key={item._id || `${item.companyName}-${idx}`}
              className="rounded-xl sm:rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5 sm:p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 font-black flex items-center justify-center text-sm shrink-0">
                    {(item.companyName || "I")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate flex items-center gap-1.5">
                      <Building2 size={13} className="text-orange-500 shrink-0" />
                      <span className="truncate">{item.companyName}</span>
                    </h4>
                    <p className="text-[11px] sm:text-xs font-semibold text-slate-600 truncate mt-0.5">
                      {item.position || "Intern"}
                    </p>
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 uppercase tracking-wide ${badgeClass}`}>
                  {status}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2.5 border-t border-slate-200/60 text-[11px] sm:text-xs text-slate-600">
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate">{item.location || "—"}</span>
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <IndianRupee size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate font-semibold text-slate-700">
                    {formatInternshipCompensation(item)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <Calendar size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate">
                    {startLabel} → {endLabel}
                  </span>
                </div>
                {levelText && (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Layers size={12} className="text-slate-400 shrink-0" />
                    <span className="truncate">Level: {levelText}</span>
                  </div>
                )}
              </div>

              {item.completionNote && (
                <p className="text-[11px] text-slate-500 bg-white border border-slate-100 rounded-lg px-2.5 py-1.5">
                  {item.completionNote}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default InternshipHistorySection;
