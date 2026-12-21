import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Trash2,
  Copy,
  CopyPlus,
  Download,
  Check,
  Loader2,
  X,
  RotateCcw,
} from "lucide-react";
import scheduleService from "../../../services/scheduleService";
import { useGetAllDepartmentsQuery } from "../../../redux/api/authApi";
import ScheduleTemplateView from "./ScheduleTemplateView";
import ScheduleErrorModal, { buildScheduleErrorInfo } from "./ScheduleErrorModal";
import Loader from "../../shared/loader/Loader";
import EmptyState from "../../shared/empty-state/EmptyState";
import Header from "../../shared/sidebar/Header";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import { confirmDelete } from "../../shared/modal/DeleteConfirmModal";
import {
  detectScheduleTemplateType,
  DEPARTMENT_META,
  getCurrentStaffContext,
} from "./scheduleTemplates";
import { usePermissions } from "../../../hooks/usePermissions";
import SecurityHelmet from "../../shared/SecurityHelmet";

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const WEEKDAY_OPTIONS = [
  { value: "all", label: "All Days" },
  { value: "Monday", label: "Monday" },
  { value: "Tuesday", label: "Tuesday" },
  { value: "Wednesday", label: "Wednesday" },
  { value: "Thursday", label: "Thursday" },
  { value: "Friday", label: "Friday" },
  { value: "Saturday", label: "Saturday" },
  { value: "Sunday", label: "Sunday" },
];

const DEPT_DISPLAY_ORDER = ["ITEG", "MEG", "BEG", "BTECH"];

const getTodayIstInputDate = () => {
  const ist = new Date(Date.now() + 330 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const DailyScheduleList = () => {
  const navigate = useNavigate();
  const authState = useSelector((state) => state.auth || {});
  const initialStaffCtx = useMemo(() => getCurrentStaffContext(authState, []), [authState]);
  const { data: departmentsRes } = useGetAllDepartmentsQuery(undefined, {
    skip: !initialStaffCtx.isGlobalRole,
  });
  const departments = useMemo(
    () => (departmentsRes?.data || []).filter((d) => d.isActive !== false),
    [departmentsRes]
  );

  const staffCtx = useMemo(
    () => getCurrentStaffContext(authState, departments),
    [authState, departments]
  );

  const { hasPermission } = usePermissions();
  const isSuperAdmin = staffCtx.role === "superadmin";
  // SuperAdmin view is strictly day-wise read-only; department faculty create/edit schedules
  const canCreate = !isSuperAdmin && hasPermission("Page_DailySchedule", "create");
  const canUpdate = !isSuperAdmin && hasPermission("Page_DailySchedule", "update");
  const canDelete = !isSuperAdmin && hasPermission("Page_DailySchedule", "delete");

  const todayIstDate = getTodayIstInputDate();
  const [schedules, setSchedules] = useState([]);
  const [serverScope, setServerScope] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState("all"); // "all" or templateType/deptId
  const [startDate, setStartDate] = useState(() => (isSuperAdmin ? todayIstDate : ""));
  const [endDate, setEndDate] = useState(() => (isSuperAdmin ? todayIstDate : ""));
  const [dayNameFilter, setDayNameFilter] = useState("all");
  const [dayNumberFilter, setDayNumberFilter] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Duplicate Modal
  const [duplicateTarget, setDuplicateTarget] = useState(null);
  const [dupDate, setDupDate] = useState("");
  const [dupDayNumber, setDupDayNumber] = useState("");
  const [isDuplicating, setIsDuplicating] = useState(false);

  // Published Row Download / Copy Image Export State
  const hiddenExportRef = useRef(null);
  const [pendingExport, setPendingExport] = useState(null); // { schedule, mode: "download" | "copy" }
  const [copiedScheduleId, setCopiedScheduleId] = useState(null);
  const [errorPopup, setErrorPopup] = useState(null);

  const handleMarkScheduleExported = useCallback(async (scheduleId, mode) => {
    if (!scheduleId) return;
    setSchedules((prev) =>
      prev.map((s) =>
        s._id === scheduleId
          ? { ...s, isExportPending: false, exportedAt: new Date().toISOString(), lastExportType: mode }
          : s
      )
    );
    try {
      await scheduleService.markScheduleExported(scheduleId, mode);
    } catch (err) {
      console.error("Mark schedule exported error:", err);
    }
  }, []);

  const handleTriggerRowExport = useCallback((scheduleItem, mode) => {
    if (!scheduleItem || scheduleItem.status !== "published") {
      setErrorPopup({
        title: "Schedule Not Published",
        subtitle: "Publish required before export",
        message: "Please publish the schedule before downloading or copying it.",
      });
      return;
    }
    if (pendingExport) return;
    setPendingExport({ schedule: scheduleItem, mode });
  }, [pendingExport]);

  useEffect(() => {
    if (!pendingExport) return undefined;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const actions = hiddenExportRef.current;
        if (!actions) return;
        const ok =
          pendingExport.mode === "download"
            ? await actions.exportPNG()
            : await actions.copyImage();
        if (!cancelled && ok) {
          if (pendingExport.mode === "copy") {
            setCopiedScheduleId(pendingExport.schedule._id);
            setTimeout(
              () => setCopiedScheduleId((prev) => (prev === pendingExport.schedule._id ? null : prev)),
              2500
            );
          }
          if (pendingExport.schedule?.isExportPending) {
            handleMarkScheduleExported(pendingExport.schedule._id, pendingExport.mode);
          }
        }
      } finally {
        if (!cancelled) {
          setPendingExport(null);
        }
      }
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pendingExport, handleMarkScheduleExported]);

  // Build department filter dropdown options for global roles
  const deptTabs = useMemo(() => {
    const base = [
      { value: "all", key: "all", label: "All Departments", templateType: "", departmentId: "" },
    ];
    if (departments.length > 0) {
      departments.forEach((d) => {
        const tmplType = detectScheduleTemplateType(d);
        const meta = DEPARTMENT_META[tmplType] || DEPARTMENT_META.ITEG;
        base.push({
          value: d._id,
          key: d._id,
          label: d.name || meta.label,
          shortLabel: meta.label,
          fullName: d.name,
          templateType: tmplType,
          departmentId: d._id,
        });
      });
    } else {
      ["ITEG", "MEG", "BEG", "BTECH"].forEach((tKey) => {
        base.push({
          value: tKey,
          key: tKey,
          label: DEPARTMENT_META[tKey].label,
          shortLabel: DEPARTMENT_META[tKey].label,
          fullName: DEPARTMENT_META[tKey].fullName,
          templateType: tKey,
          departmentId: "",
        });
      });
    }
    return base;
  }, [departments]);

  const activeDeptTab = useMemo(
    () => deptTabs.find((t) => t.key === selectedDeptFilter) || deptTabs[0],
    [deptTabs, selectedDeptFilter]
  );

  // Fetch Schedules
  const fetchSchedules = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = {
        page,
        limit: isSuperAdmin ? 40 : 15,
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        dayName: isSuperAdmin && dayNameFilter !== "all" ? dayNameFilter : undefined,
        dayNumber: isSuperAdmin && dayNumberFilter.trim() ? dayNumberFilter.trim() : undefined,
      };

      if (!isSuperAdmin && staffCtx.isGlobalRole && selectedDeptFilter !== "all" && activeDeptTab) {
        if (activeDeptTab.departmentId) params.departmentId = activeDeptTab.departmentId;
        if (activeDeptTab.templateType) params.templateType = activeDeptTab.templateType;
      }

      const res = await scheduleService.getAllSchedules(params);
      if (res?.scope) {
        setServerScope(res.scope);
      }
      if (res?.data) {
        setSchedules(res.data);
        setTotalPages(res.pagination?.totalPages || 1);
        setTotalCount(res.pagination?.total || 0);
      }
    } catch (err) {
      console.error("Fetch schedules error:", err);
      setErrorPopup({
        title: "Unable to Load Schedules",
        subtitle: "Please try again",
        message: err?.response?.data?.message || "Failed to fetch schedules",
      });
    } finally {
      setIsLoading(false);
    }
  }, [
    page,
    isSuperAdmin,
    search,
    statusFilter,
    startDate,
    endDate,
    dayNameFilter,
    dayNumberFilter,
    staffCtx.isGlobalRole,
    selectedDeptFilter,
    activeDeptTab,
  ]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const handleCreateSchedule = () => {
    if (staffCtx.isGlobalRole && selectedDeptFilter !== "all" && activeDeptTab) {
      const q = new URLSearchParams();
      if (activeDeptTab.departmentId) q.set("departmentId", activeDeptTab.departmentId);
      if (activeDeptTab.templateType) q.set("templateType", activeDeptTab.templateType);
      navigate(`/daily-schedule/create?${q.toString()}`);
      return;
    }
    navigate("/daily-schedule/create");
  };

  const handleDelete = async (id, dateStr) => {
    const confirmed = await confirmDelete({
      title: "Delete Daily Schedule",
      message: `Are you sure you want to delete the schedule for ${dateStr}? All associated timetable data will be permanently removed.`,
      itemName: `Schedule ${dateStr}`,
    });

    if (!confirmed) return;

    try {
      await scheduleService.deleteSchedule(id);
      toast.success("Schedule deleted successfully");
      fetchSchedules();
    } catch (err) {
      console.error("Delete schedule error:", err);
      setErrorPopup({
        title: "Unable to Delete Schedule",
        subtitle: "Action failed",
        message: err?.response?.data?.message || "Failed to delete schedule",
      });
    }
  };

  const handleOpenDuplicate = (schedule) => {
    setDuplicateTarget(schedule);
    const d = new Date(schedule.scheduleDate || Date.now());
    d.setDate(d.getDate() + 1);
    const month = `${d.getMonth() + 1}`.padStart(2, "0");
    const day = `${d.getDate()}`.padStart(2, "0");
    setDupDate(`${d.getFullYear()}-${month}-${day}`);

    if (schedule.dayNumber) {
      const match = schedule.dayNumber.match(/\d+/);
      if (match) {
        const nextNum = parseInt(match[0], 10) + 1;
        const prefix = schedule.dayNumber.replace(/\d+.*$/, "").trim() || "Day";
        setDupDayNumber(`${prefix} ${nextNum < 10 ? `0${nextNum}` : nextNum}`);
      } else {
        setDupDayNumber(schedule.dayNumber);
      }
    } else {
      setDupDayNumber("");
    }
  };

  const handleDuplicateSubmit = async (e) => {
    e.preventDefault();
    if (!dupDate) {
      setErrorPopup({
        title: "Target Date Required",
        subtitle: "Required field missing",
        message: "Please pick a target date before duplicating the schedule.",
      });
      return;
    }

    try {
      setIsDuplicating(true);
      const [yStr, mStr, dStr] = dupDate.split("-");
      const targetD = new Date(Number(yStr), Number(mStr) - 1, Number(dStr));
      const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ];

      const dayStr = `${targetD.getDate()}`.padStart(2, "0");
      const monthStr = `${targetD.getMonth() + 1}`.padStart(2, "0");
      const formattedDate = `${dayStr}-${monthStr}-${targetD.getFullYear()}`;
      const dayName = days[targetD.getDay()];
      const monthYear = `${months[targetD.getMonth()]} ${targetD.getFullYear()}`;

      const res = await scheduleService.duplicateSchedule(duplicateTarget._id, {
        targetDate: dupDate,
        formattedDate,
        dayName,
        dayNumber: dupDayNumber,
        monthYear,
      });

      toast.success("Schedule duplicated! Opening editor...");
      setDuplicateTarget(null);
      if (res?.data?._id) {
        navigate(`/daily-schedule/edit/${res.data._id}`);
      } else {
        fetchSchedules();
      }
    } catch (err) {
      console.error("Duplicate error:", err);
      setErrorPopup(buildScheduleErrorInfo(err, "Unable to Duplicate Schedule", "Failed to duplicate schedule"));
    } finally {
      setIsDuplicating(false);
    }
  };

  const getScheduleStrength = (item) => {
    if (!item) return 0;
    if (item.totalStrength) return item.totalStrength;
    const tType = detectScheduleTemplateType(item);
    if (tType === "MEG" && Array.isArray(item.megColumns)) {
      return item.megColumns.reduce((acc, c) => acc + (Number(c.strength) || 0), 0);
    }
    return (item.rows || []).reduce((acc, r) => acc + (Number(r.strength) || 0), 0);
  };

  const getScheduleUnitLabel = (item) => {
    if (!item) return "0 classes";
    const tType = detectScheduleTemplateType(item);
    if (tType === "MEG") return `${item.megColumns?.length || 0} batches`;
    if (tType === "BTECH") return `${item.btechColumns?.length || 0} branches`;
    return `${item.rows?.length || 0} classes`;
  };

  const resolvedScopedType = serverScope?.isDeptScoped
    ? serverScope.templateType || staffCtx.templateType
    : staffCtx.templateType;
  const currentDeptMeta = DEPARTMENT_META[resolvedScopedType] || DEPARTMENT_META.ITEG;

  const dayGroups = useMemo(() => {
    if (!isSuperAdmin) return [];
    const groupsMap = new Map();

    schedules.forEach((item) => {
      const dateKey =
        item.formattedDate ||
        (item.scheduleDate ? String(item.scheduleDate).slice(0, 10) : "Unknown");
      const tType = detectScheduleTemplateType(item);

      if (!groupsMap.has(dateKey)) {
        groupsMap.set(dateKey, {
          key: dateKey,
          formattedDate: item.formattedDate || dateKey,
          dayName: item.dayName || "",
          monthYear: item.monthYear || "",
          scheduleDateMs: item.scheduleDate ? new Date(item.scheduleDate).getTime() : 0,
          items: [],
          byType: {},
          dayNumbers: new Set(),
        });
      }

      const group = groupsMap.get(dateKey);
      group.items.push(item);
      if (!group.byType[tType]) {
        group.byType[tType] = item;
      }
      if (item.dayNumber && String(item.dayNumber).trim()) {
        group.dayNumbers.add(String(item.dayNumber).trim());
      }
    });

    const list = Array.from(groupsMap.values()).map((group) => {
      const sortedItems = [...group.items].sort((a, b) => {
        const idxA = DEPT_DISPLAY_ORDER.indexOf(detectScheduleTemplateType(a));
        const idxB = DEPT_DISPLAY_ORDER.indexOf(detectScheduleTemplateType(b));
        const orderA = idxA === -1 ? 99 : idxA;
        const orderB = idxB === -1 ? 99 : idxB;
        return orderA - orderB;
      });

      const deptStatuses = DEPT_DISPLAY_ORDER.map((tType) => {
        const meta = DEPARTMENT_META[tType] || DEPARTMENT_META.ITEG;
        return {
          type: tType,
          label: meta.label,
          badgeClass: meta.badgeClass,
          dotClass: meta.dotClass,
          hasSchedule: Boolean(group.byType[tType]),
        };
      });

      return {
        ...group,
        items: sortedItems,
        dayNumbers: Array.from(group.dayNumbers),
        deptStatuses,
        completedCount: deptStatuses.filter((d) => d.hasSchedule).length,
      };
    });

    list.sort((a, b) => b.scheduleDateMs - a.scheduleDateMs);
    return list;
  }, [isSuperAdmin, schedules]);

  const isTodaySelected = Boolean(startDate && endDate && startDate === todayIstDate && endDate === todayIstDate);

  const hasActiveFilters = Boolean(
    search ||
      (statusFilter && statusFilter !== "all") ||
      (isSuperAdmin
        ? !isTodaySelected || dayNameFilter !== "all" || dayNumberFilter.trim()
        : startDate || endDate || (staffCtx.isGlobalRole && selectedDeptFilter !== "all"))
  );

  return (
    <>
      <SecurityHelmet
        title="Daily Schedule"
        description="View, manage, and export department-wise Daily Lecture Schedules."
      />
      <Header
        title={
          staffCtx.isGlobalRole
            ? "Daily Schedule"
            : `${currentDeptMeta.label} Daily Schedule`
        }
        badge={`${totalCount} Schedules`}
        breadcrumbs={[
          { label: "Dashboard", path: "/" },
          { label: "Daily Schedule" },
        ]}
      >
        <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 flex-wrap">
          {canCreate && (
            <button
              type="button"
              onClick={handleCreateSchedule}
              className="rounded-xl bg-orange-500 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-white transition-all duration-200 hover:bg-orange-600 hover:shadow-md hover:scale-[1.02] active:scale-[0.98] inline-flex items-center justify-center gap-1.5 shrink-0 shadow-2xs cursor-pointer"
            >
              <Plus size={16} />
              <span>
                Create{" "}
                {staffCtx.isGlobalRole
                  ? activeDeptTab?.templateType
                    ? `${activeDeptTab.label} Schedule`
                    : "Schedule"
                  : `${currentDeptMeta.label} Schedule`}
              </span>
            </button>
          )}
        </div>
      </Header>

      <div className="p-3 sm:p-5 lg:p-6 w-full min-h-screen bg-gray-50/40 space-y-4 sm:space-y-5">
        {/* TOP CONTROL BAR: Searchbar on Left & Department/Status/Date Filters on Opposite Side */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-2xs">
          {/* Search Input on Left - Matching standard width across software */}
          <div className="relative w-full lg:flex-1 lg:min-w-[280px] lg:max-w-md">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by date, department, class, subject, or faculty..."
              className="w-full pl-9 pr-8 h-10 text-xs sm:text-sm font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 hover:bg-white text-slate-800 placeholder-slate-400 transition shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* Filters on Opposite Side (Right) */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-end">
            {!isSuperAdmin && staffCtx.isGlobalRole && (
              <div className="w-full sm:w-48">
                <SelectDropdown
                  value={selectedDeptFilter}
                  onChange={(val) => {
                    setSelectedDeptFilter(val || "all");
                    setPage(1);
                  }}
                  options={deptTabs}
                  placeholder="All Departments"
                  className="w-full"
                  buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  menuClassName="w-full min-w-[200px] z-50 shadow-xl border border-slate-100 rounded-xl max-h-64"
                />
              </div>
            )}

            {isSuperAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (isTodaySelected) {
                      setStartDate("");
                      setEndDate("");
                    } else {
                      setStartDate(todayIstDate);
                      setEndDate(todayIstDate);
                      setDayNameFilter("all");
                      setDayNumberFilter("");
                    }
                    setPage(1);
                  }}
                  className={`h-10 px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 ${
                    isTodaySelected
                      ? "bg-orange-500 border-orange-500 text-white shadow-xs"
                      : "bg-white border-slate-200 text-slate-700 hover:border-orange-500"
                  }`}
                >
                  <Calendar size={14} />
                  <span>Today</span>
                </button>

                <input
                  type="date"
                  value={startDate && endDate && startDate === endDate ? startDate : startDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStartDate(val);
                    setEndDate(val);
                    if (val) {
                      setDayNameFilter("all");
                      setDayNumberFilter("");
                    }
                    setPage(1);
                  }}
                  title="Filter by Exact Date"
                  className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 outline-none cursor-pointer"
                />

                <div className="w-full sm:w-36">
                  <SelectDropdown
                    value={dayNameFilter}
                    onChange={(val) => {
                      const nextDay = val || "all";
                      setDayNameFilter(nextDay);
                      if (nextDay !== "all") {
                        setStartDate("");
                        setEndDate("");
                      }
                      setPage(1);
                    }}
                    options={WEEKDAY_OPTIONS}
                    placeholder="All Days"
                    className="w-full"
                    buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  />
                </div>

                <input
                  type="text"
                  value={dayNumberFilter}
                  onChange={(e) => {
                    const nextDayNum = e.target.value;
                    setDayNumberFilter(nextDayNum);
                    if (nextDayNum.trim()) {
                      setStartDate("");
                      setEndDate("");
                    }
                    setPage(1);
                  }}
                  placeholder="Day No. (e.g. Day 68)"
                  className="h-10 w-full sm:w-36 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 focus:border-orange-500 outline-none placeholder:text-slate-400"
                />
              </>
            ) : (
              <>
                <div className="w-full sm:w-36">
                  <SelectDropdown
                    value={statusFilter}
                    onChange={(val) => {
                      setStatusFilter(val || "all");
                      setPage(1);
                    }}
                    options={STATUS_OPTIONS}
                    className="w-full"
                    buttonClassName="h-10 w-full flex items-center justify-between gap-1.5 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 cursor-pointer"
                  />
                </div>

                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  title="From Date"
                  className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 outline-none cursor-pointer"
                />

                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  title="To Date"
                  className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-semibold shadow-2xs hover:border-orange-500 outline-none cursor-pointer"
                />
              </>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setStartDate(isSuperAdmin ? todayIstDate : "");
                  setEndDate(isSuperAdmin ? todayIstDate : "");
                  setDayNameFilter("all");
                  setDayNumberFilter("");
                  if (staffCtx.isGlobalRole) setSelectedDeptFilter("all");
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 text-orange-600 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* SCHEDULES CONTENT: Day-Wise 4-Dept Read-Only View for SuperAdmin, Table View for Dept Faculty */}
        <div className={isSuperAdmin ? "space-y-4" : "overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs"}>
          {isLoading ? (
            <div className="py-20 flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white">
              <Loader />
            </div>
          ) : schedules.length === 0 ? (
            <div className="py-12 rounded-2xl border border-slate-200/80 bg-white">
              <EmptyState
                title="No Daily Schedules Found"
                description={
                  isSuperAdmin
                    ? "No department faculty has created a daily schedule matching your selected date/day filters."
                    : "Get started by creating a department-wise daily timetable or reset your filters."
                }
                actionButton={
                  canCreate ? (
                    <button
                      onClick={handleCreateSchedule}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      <Plus size={15} />
                      Create First Schedule
                    </button>
                  ) : null
                }
              />
            </div>
          ) : isSuperAdmin ? (
            <div className="space-y-4">
              {dayGroups.map((group) => {
                const missingDepts = group.deptStatuses.filter((d) => !d.hasSchedule);

                return (
                  <div
                    key={group.key}
                    className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden"
                  >
                    {/* Day Group Header */}
                    <div className="w-full px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-slate-50/90 via-white to-orange-50/30 border-b border-slate-200/70 text-left">
                      <div className="flex items-center gap-3 flex-wrap">
                        <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                          <Calendar size={17} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm sm:text-base font-black text-slate-900">
                              {group.formattedDate}
                            </span>
                            {group.dayName && (
                              <span className="text-xs font-bold text-slate-600">
                                · {group.dayName}
                              </span>
                            )}
                            {group.dayNumbers.map((dn) => (
                              <span
                                key={dn}
                                className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-orange-200 bg-orange-50 text-orange-700"
                              >
                                {dn}
                              </span>
                            ))}
                          </div>
                          <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                            {group.monthYear ? `${group.monthYear} · ` : ""}
                            {group.completedCount} of 4 departments uploaded
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {group.deptStatuses.map((ds) => (
                          <span
                            key={ds.type}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                              ds.hasSchedule
                                ? `${ds.badgeClass}`
                                : "bg-slate-50 text-slate-400 border-slate-200"
                            }`}
                          >
                            {ds.hasSchedule ? (
                              <CheckCircle2 size={11} />
                            ) : (
                              <Clock size={11} />
                            )}
                            <span>{ds.label}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* All Departments Schedules for This Day (Read-Only, Always Visible) */}
                    <div className="p-3 sm:p-5 space-y-6 bg-slate-50/40">
                        {group.items.map((item) => {
                          const tType = detectScheduleTemplateType(item);
                          const meta = DEPARTMENT_META[tType] || DEPARTMENT_META.ITEG;

                          return (
                            <div
                              key={item._id}
                              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
                            >
                              <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border ${meta.badgeClass}`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                                    {item.department || meta.label}
                                  </span>
                                  {item.dayNumber && (
                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
                                      {item.dayNumber}
                                    </span>
                                  )}
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-full border ${
                                      item.status === "published"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border-amber-200"
                                    }`}
                                  >
                                    {item.status === "published" ? "Published" : "Draft"}
                                  </span>
                                </div>

                                <span className="text-[11px] font-semibold text-slate-500">
                                  Created by{" "}
                                  <strong className="text-slate-800">
                                    {item.createdBy?.name || "Department Faculty"}
                                  </strong>
                                </span>
                              </div>

                              <div className="p-2 sm:p-3 overflow-x-auto">
                                <ScheduleTemplateView
                                  schedule={item}
                                  allowExport={item.status === "published"}
                                  onExportSuccess={(mode) => {
                                    if (item.isExportPending) {
                                      handleMarkScheduleExported(item._id, mode);
                                    }
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}

                        {missingDepts.length > 0 && (
                          <div className="px-3.5 py-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs font-semibold text-amber-800 flex items-center gap-2">
                            <Clock size={14} className="shrink-0 text-amber-600" />
                            <span>
                              Pending for {group.formattedDate}:{" "}
                              {missingDepts.map((d) => d.label).join(", ")}
                            </span>
                          </div>
                        )}
                      </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-extrabold text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 text-left">Date & Day</th>
                  <th className="py-3.5 px-4 text-center">Day Number</th>
                  <th className="py-3.5 px-4 text-center">Classes / Batches</th>
                  <th className="py-3.5 px-4 text-center">Total Strength</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-left">Created By</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules.map((item) => {
                  const tType = detectScheduleTemplateType(item);
                  const strength = getScheduleStrength(item);
                  const isPendingExport = Boolean(item.isExportPending);

                  return (
                    <tr
                      key={item._id}
                      onClick={() => {
                        if (canUpdate) {
                          navigate(`/daily-schedule/edit/${item._id}`);
                        }
                      }}
                      title={canUpdate ? "Click row to edit schedule" : undefined}
                      className={`hover:bg-orange-50/20 transition-colors ${
                        canUpdate ? "cursor-pointer" : ""
                      }`}
                    >
                      {/* Date & Day */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                              {item.formattedDate}
                            </span>
                            {isPendingExport && (
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200"
                                title="Newly created schedule — pending download or copy"
                              >
                                New
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-500 font-medium">
                            {item.dayName}, {item.monthYear}
                          </span>
                        </div>
                      </td>

                      {/* Day Number */}
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-700">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border border-orange-200 bg-orange-50 text-orange-700">
                          {item.dayNumber || (tType === "BTECH" ? "Combined" : "Day -")}
                        </span>
                      </td>

                      {/* Classes / Batches */}
                      <td className="py-3.5 px-4 text-center font-bold text-slate-800 text-xs sm:text-sm">
                        {getScheduleUnitLabel(item)}
                      </td>

                      {/* Total Strength */}
                      <td className="py-3.5 px-4 text-center">
                        {tType === "BTECH" && strength === 0 ? (
                          <span className="text-xs text-slate-400 font-semibold">—</span>
                        ) : (
                          <>
                            <span className="font-black text-slate-900 text-sm">{strength}</span>
                            <span className="text-[10px] text-slate-400 font-semibold block uppercase">
                              students
                            </span>
                          </>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-bold rounded-full border ${
                            item.status === "published"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.status === "published" ? "bg-emerald-500" : "bg-amber-500"
                            }`}
                          />
                          {item.status === "published" ? "Published" : "Draft"}
                        </span>
                      </td>

                      {/* Created By */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="font-bold text-slate-900 text-xs sm:text-sm">
                          {item.createdBy?.name || "Staff Member"}
                        </div>
                        <span className="text-[11px] text-slate-400 capitalize font-medium">
                          {item.createdBy?.role || "Faculty"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          {item.status === "published" && (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(pendingExport)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTriggerRowExport(item, "download");
                                }}
                                className="h-8 px-2.5 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-500 text-orange-600 hover:text-white flex items-center justify-center gap-1 text-[11px] font-bold transition disabled:opacity-50 cursor-pointer"
                                title="Download Schedule Image"
                              >
                                {pendingExport?.schedule?._id === item._id && pendingExport?.mode === "download" ? (
                                  <Loader2 size={14} className="animate-spin" />
                                ) : (
                                  <Download size={14} />
                                )}
                                <span className="hidden xl:inline">Download</span>
                              </button>

                              <button
                                type="button"
                                disabled={Boolean(pendingExport)}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTriggerRowExport(item, "copy");
                                }}
                                className="h-8 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 flex items-center justify-center gap-1 text-[11px] font-bold transition disabled:opacity-50 cursor-pointer"
                                title="Copy Schedule Image"
                              >
                                {pendingExport?.schedule?._id === item._id && pendingExport?.mode === "copy" ? (
                                  <Loader2 size={14} className="animate-spin text-emerald-600" />
                                ) : copiedScheduleId === item._id ? (
                                  <Check size={14} className="text-emerald-600" />
                                ) : (
                                  <Copy size={14} />
                                )}
                                <span className="hidden xl:inline">
                                  {copiedScheduleId === item._id ? "Copied" : "Copy"}
                                </span>
                              </button>
                            </>
                          )}

                          {canCreate && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenDuplicate(item);
                              }}
                              className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-600 hover:text-purple-600 flex items-center justify-center transition cursor-pointer"
                              title="Duplicate / Clone Schedule"
                            >
                              <CopyPlus size={15} />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(item._id, item.formattedDate);
                              }}
                              className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                              title="Delete Schedule"
                            >
                              <Trash2 size={15} className="text-rose-500" />
                            </button>
                          )}

                          {item.status !== "published" && !canCreate && !canDelete && (
                            <span className="text-[11px] font-medium text-slate-400">Draft</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {totalPages > 1 && (
            <div
              className={`flex items-center justify-between p-4 text-xs text-slate-600 ${
                isSuperAdmin
                  ? "rounded-2xl border border-slate-200/80 bg-white shadow-2xs"
                  : "border-t border-slate-200 bg-slate-50/50"
              }`}
            >
              <div>
                Showing page <span className="font-bold text-slate-900">{page}</span> of{" "}
                <span className="font-bold text-slate-900">{totalPages}</span> ({totalCount} total schedules)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-bold cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* DUPLICATE SCHEDULE MODAL */}
      {duplicateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                  <Copy size={15} />
                </div>
                Duplicate {duplicateTarget.department || ""} Schedule
              </h3>
              <button
                onClick={() => setDuplicateTarget(null)}
                className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-600 font-medium">
              Clone schedule layout and assignments from{" "}
              <strong className="text-slate-900">{duplicateTarget.formattedDate}</strong> to a new date.
            </p>

            <form onSubmit={handleDuplicateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Schedule Date *
                </label>
                <input
                  type="date"
                  required
                  value={dupDate}
                  onChange={(e) => setDupDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50/50 text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Target Academic Day Number (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Day 69"
                  value={dupDayNumber}
                  onChange={(e) => setDupDayNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50/50 text-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDuplicateTarget(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDuplicating}
                  className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-xl disabled:opacity-50 cursor-pointer"
                >
                  {isDuplicating ? "Duplicating..." : "Duplicate & Edit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Off-screen renderer used to capture high-res PNG when downloading/copying from a published row */}
      {pendingExport && (
        <div
          data-offscreen-export-host="true"
          aria-hidden="true"
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            opacity: 0,
            pointerEvents: "none",
            zIndex: -9999,
            width: "1600px",
          }}
        >
          <ScheduleTemplateView
            ref={hiddenExportRef}
            schedule={pendingExport.schedule}
            allowExport={pendingExport.schedule?.status === "published"}
            hideToolbar={true}
          />
        </div>
      )}

      <ScheduleErrorModal
        errorInfo={errorPopup}
        onClose={() => setErrorPopup(null)}
        onViewExisting={
          !isSuperAdmin
            ? (existingId) => {
                setErrorPopup(null);
                setDuplicateTarget(null);
                navigate(`/daily-schedule/edit/${existingId}`);
              }
            : undefined
        }
      />
    </>
  );
};

export default DailyScheduleList;
