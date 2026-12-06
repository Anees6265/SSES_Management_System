import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Calendar,
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Copy,
  Users,
  Clock,
  Sparkles,
  CheckCircle,
  X,
  RotateCcw,
  Building2,
} from "lucide-react";
import scheduleService from "../../../services/scheduleService";
import { useGetAllDepartmentsQuery } from "../../../redux/api/authApi";
import ScheduleTemplateView from "./ScheduleTemplateView";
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

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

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

  const [schedules, setSchedules] = useState([]);
  const [serverScope, setServerScope] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState("all"); // "all" or templateType/deptId
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Preview Modal
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Duplicate Modal
  const [duplicateTarget, setDuplicateTarget] = useState(null);
  const [dupDate, setDupDate] = useState("");
  const [dupDayNumber, setDupDayNumber] = useState("");
  const [isDuplicating, setIsDuplicating] = useState(false);

  // Build department filter pills for global roles
  const deptTabs = useMemo(() => {
    const base = [
      { key: "all", label: "All Departments", templateType: "", departmentId: "" },
    ];
    if (departments.length > 0) {
      departments.forEach((d) => {
        const tmplType = detectScheduleTemplateType(d);
        const meta = DEPARTMENT_META[tmplType] || DEPARTMENT_META.ITEG;
        base.push({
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
        limit: 15,
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };

      if (staffCtx.isGlobalRole && selectedDeptFilter !== "all" && activeDeptTab) {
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
      toast.error(err?.response?.data?.message || "Failed to fetch schedules");
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter, startDate, endDate, staffCtx.isGlobalRole, selectedDeptFilter, activeDeptTab]);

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
      toast.error(err?.response?.data?.message || "Failed to delete schedule");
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
      toast.error("Please pick a target date");
      return;
    }

    try {
      setIsDuplicating(true);
      const targetD = new Date(dupDate);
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
      toast.error("Failed to duplicate schedule");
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

  const latestSchedule = schedules[0];
  const resolvedScopedType = serverScope?.isDeptScoped
    ? serverScope.templateType || staffCtx.templateType
    : staffCtx.templateType;
  const resolvedScopedDeptName = serverScope?.isDeptScoped
    ? serverScope.departmentName || staffCtx.departmentName
    : staffCtx.departmentName;
  const currentDeptMeta = DEPARTMENT_META[resolvedScopedType] || DEPARTMENT_META.ITEG;

  const hasActiveFilters = Boolean(
    search ||
      (statusFilter && statusFilter !== "all") ||
      startDate ||
      endDate ||
      (staffCtx.isGlobalRole && selectedDeptFilter !== "all")
  );

  return (
    <>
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
          {!staffCtx.isGlobalRole && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${currentDeptMeta.badgeClass}`}
            >
              <Building2 size={14} />
              <span>{resolvedScopedDeptName}</span>
            </span>
          )}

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
        </div>
      </Header>

      <div className="p-3 sm:p-5 lg:p-6 w-full min-h-screen bg-gray-50/40 space-y-4 sm:space-y-5">
        {/* DEPARTMENT SELECTOR TABS (For Global Roles: Superadmin / Admin) */}
        {staffCtx.isGlobalRole && (
          <div className="bg-white border border-slate-200/80 p-2 sm:p-2.5 rounded-2xl shadow-2xs flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2 flex items-center gap-1.5">
              <Building2 size={13} className="text-orange-500" />
              Department:
            </span>
            {deptTabs.map((tab) => {
              const isSelected = selectedDeptFilter === tab.key;
              const meta = DEPARTMENT_META[tab.templateType];
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setSelectedDeptFilter(tab.key);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? meta?.activeTabClass || "bg-orange-500 text-white border-orange-500 shadow-xs"
                      : "bg-slate-50/80 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {tab.templateType && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isSelected ? "bg-white" : meta?.dotClass || "bg-slate-400"
                      }`}
                    />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Schedules
              </p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{totalCount}</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {staffCtx.isGlobalRole
                  ? activeDeptTab?.templateType
                    ? `${activeDeptTab.label} timetables`
                    : "All departments"
                  : `${currentDeptMeta.label} timetables`}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0 border border-orange-100">
              <Calendar className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Latest Schedule
              </p>
              <h3 className="text-lg font-black text-slate-900 mt-1 truncate max-w-[160px]">
                {latestSchedule ? latestSchedule.formattedDate : "No Schedule"}
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5 truncate max-w-[160px]">
                {latestSchedule
                  ? `${latestSchedule.dayName}${latestSchedule.dayNumber ? ` (${latestSchedule.dayNumber})` : ""}`
                  : "Create first"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Students Scheduled
              </p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">
                {latestSchedule ? getScheduleStrength(latestSchedule) : 0}
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {latestSchedule ? getScheduleUnitLabel(latestSchedule) : "In latest schedule"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Department Templates
              </p>
              <h3 className="text-sm font-bold text-slate-900 mt-1">
                {staffCtx.isGlobalRole
                  ? "ITEG · MEG · BEG · B.Tech"
                  : `${currentDeptMeta.label} Official Format`}
              </h3>
              <div className="flex items-center gap-1 text-xs text-emerald-600 font-bold mt-1">
                <CheckCircle className="w-3.5 h-3.5" /> PNG & Excel Ready
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-100">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* SEARCH & FILTER BAR */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-2xs">
          <div className="relative flex-1 max-w-full md:max-w-md">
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
              className="w-full pl-9 pr-8 h-10 text-xs sm:text-sm font-semibold border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 hover:bg-white text-slate-800 placeholder-slate-400 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
            <SelectDropdown
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val || "all");
                setPage(1);
              }}
              options={STATUS_OPTIONS}
              className="w-full sm:w-36"
              buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold transition hover:border-orange-400 cursor-pointer"
            />

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              title="From Date"
              className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold hover:border-orange-400 outline-none cursor-pointer"
            />

            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              title="To Date"
              className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold hover:border-orange-400 outline-none cursor-pointer"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setStartDate("");
                  setEndDate("");
                  if (staffCtx.isGlobalRole) setSelectedDeptFilter("all");
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-orange-600 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* SCHEDULES TABLE */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          {isLoading ? (
            <div className="py-20 flex items-center justify-center">
              <Loader />
            </div>
          ) : schedules.length === 0 ? (
            <div className="py-12">
              <EmptyState
                title="No Daily Schedules Found"
                description="Get started by creating a department-wise daily timetable or reset your filters."
                actionButton={
                  <button
                    onClick={handleCreateSchedule}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    <Plus size={15} />
                    Create First Schedule
                  </button>
                }
              />
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-extrabold text-[11px] uppercase tracking-wider">
                  <th className="py-3.5 px-4 text-left">Department</th>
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
                  const meta = DEPARTMENT_META[tType] || DEPARTMENT_META.ITEG;
                  const strength = getScheduleStrength(item);

                  return (
                    <tr key={item._id} className="hover:bg-orange-50/20 transition-colors">
                      {/* Department Badge */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {item.department || meta.label}
                        </span>
                      </td>

                      {/* Date & Day */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-900 text-sm">
                            {item.formattedDate}
                          </span>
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
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedSchedule(item);
                              setIsPreviewOpen(true);
                            }}
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-orange-50 hover:border-orange-300 text-slate-600 hover:text-orange-600 flex items-center justify-center transition cursor-pointer"
                            title="View Official Template & Export Image"
                          >
                            <Eye size={15} />
                          </button>

                          <button
                            onClick={() => navigate(`/daily-schedule/edit/${item._id}`)}
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-600 hover:text-blue-600 flex items-center justify-center transition cursor-pointer"
                            title="Edit Schedule"
                          >
                            <Edit size={15} />
                          </button>

                          <button
                            onClick={() => handleOpenDuplicate(item)}
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-600 hover:text-purple-600 flex items-center justify-center transition cursor-pointer"
                            title="Duplicate / Clone Schedule"
                          >
                            <Copy size={15} />
                          </button>

                          <button
                            onClick={() => handleDelete(item._id, item.formattedDate)}
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                            title="Delete Schedule"
                          >
                            <Trash2 size={15} className="text-rose-500" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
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

      {/* PREVIEW & EXPORT MODAL */}
      {isPreviewOpen && selectedSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[96vw] xl:max-w-[1450px] 2xl:max-w-[1550px] max-h-[94vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                  <Calendar size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base leading-tight">
                    {selectedSchedule.department || detectScheduleTemplateType(selectedSchedule)} Official Schedule:{" "}
                    {selectedSchedule.formattedDate}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {selectedSchedule.dayName}
                    {selectedSchedule.dayNumber ? ` (${selectedSchedule.dayNumber})` : ""}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsPreviewOpen(false);
                  setSelectedSchedule(null);
                }}
                className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3 sm:p-5 overflow-y-auto overflow-x-auto flex-1 bg-slate-100/50">
              <ScheduleTemplateView
                schedule={selectedSchedule}
                onEdit={() => {
                  setIsPreviewOpen(false);
                  navigate(`/daily-schedule/edit/${selectedSchedule._id}`);
                }}
              />
            </div>
          </div>
        </div>
      )}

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
    </>
  );
};

export default DailyScheduleList;
