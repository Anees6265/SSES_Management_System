import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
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
} from "lucide-react";
import { FiCalendar } from "react-icons/fi";
import scheduleService from "../../../services/scheduleService";
import ScheduleTemplateView from "./ScheduleTemplateView";
import Loader from "../../shared/loader/Loader";
import EmptyState from "../../shared/empty-state/EmptyState";
import Header from "../../shared/sidebar/Header";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import { confirmDelete } from "../../shared/modal/DeleteConfirmModal";

const STATUS_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const DailyScheduleList = () => {
  const navigate = useNavigate();

  const [schedules, setSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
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

  // Fetch Schedules
  const fetchSchedules = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = {
        page,
        limit: 15,
        search: search.trim(),
        status: statusFilter === "all" ? undefined : statusFilter,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };

      const res = await scheduleService.getAllSchedules(params);
      if (res?.data) {
        setSchedules(res.data);
        setTotalPages(res.pagination?.totalPages || 1);
        setTotalCount(res.pagination?.total || 0);
      }
    } catch (err) {
      console.error("Fetch schedules error:", err);
      toast.error("Failed to fetch schedules");
    } finally {
      setIsLoading(false);
    }
  }, [page, search, statusFilter, startDate, endDate]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  // Handle Delete with system popup modal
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
      toast.error("Failed to delete schedule");
    }
  };

  // Open Duplicate Modal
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
        setDupDayNumber(`Day ${nextNum < 10 ? `0${nextNum}` : nextNum}`);
      } else {
        setDupDayNumber(schedule.dayNumber);
      }
    } else {
      setDupDayNumber("");
    }
  };

  // Submit Duplicate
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
        "July", "August", "September", "October", "November", "December"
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

  // Compute KPI statistics
  const latestSchedule = schedules[0];

  const hasActiveFilters = Boolean(
    search || (statusFilter && statusFilter !== "all") || startDate || endDate
  );

  return (
    <>
      {/* ── WEBSITE STANDARD HEADER COMPONENT ── */}
      <Header
        title="Daily Schedule"
        badge={`${totalCount} Schedules`}
        breadcrumbs={[
          { label: "Dashboard", path: "/" },
          { label: "Daily Schedule" },
        ]}
      >
        <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => navigate("/daily-schedule/create")}
            className="rounded-xl bg-orange-500 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-bold text-white transition-all duration-200 hover:bg-orange-600 hover:shadow-md hover:scale-[1.02] active:scale-[0.98] inline-flex items-center justify-center gap-1.5 shrink-0 shadow-2xs cursor-pointer"
          >
            <Plus size={16} />
            <span>Create Schedule</span>
          </button>
        </div>
      </Header>

      {/* ── MAIN CONTENT CONTAINER WITH STANDARD WEBSITE PADDING & BACKGROUND ── */}
      <div className="p-3 sm:p-5 lg:p-6 w-full min-h-screen bg-gray-50/40 space-y-4 sm:space-y-6">
        {/* KPI Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {/* Card 1: Total Schedules */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs hover:shadow-xs transition">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Schedules
              </p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">{totalCount}</h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">Institute timetables</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 font-extrabold flex items-center justify-center shrink-0 border border-orange-100 shadow-2xs">
              <Calendar className="w-5 h-5 text-orange-600" />
            </div>
          </div>

          {/* Card 2: Latest Scheduled Date */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs hover:shadow-xs transition">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Latest Schedule
              </p>
              <h3 className="text-lg font-black text-slate-900 mt-1 truncate max-w-[160px]">
                {latestSchedule ? latestSchedule.formattedDate : "No Schedule"}
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5 truncate max-w-[160px]">
                {latestSchedule
                  ? `${latestSchedule.dayName} (${latestSchedule.dayNumber || "Day -"})`
                  : "Create first"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 font-extrabold flex items-center justify-center shrink-0 border border-blue-100 shadow-2xs">
              <Clock className="w-5 h-5 text-blue-600" />
            </div>
          </div>

          {/* Card 3: Total Students in Latest */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs hover:shadow-xs transition">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Students Scheduled
              </p>
              <h3 className="text-2xl font-black text-slate-900 mt-1">
                {latestSchedule ? latestSchedule.totalStrength || 0 : 0}
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                {latestSchedule ? `${latestSchedule.rows?.length || 0} classes assigned` : "In latest schedule"}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 font-extrabold flex items-center justify-center shrink-0 border border-emerald-100 shadow-2xs">
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
          </div>

          {/* Card 4: Official Template Format */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex items-center justify-between shadow-2xs hover:shadow-xs transition">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Template Format
              </p>
              <h3 className="text-sm font-bold text-slate-900 mt-1">SSISM & ITEG Standard</h3>
              <div className="flex items-center gap-1 text-xs text-emerald-600 font-bold mt-1">
                <CheckCircle className="w-3.5 h-3.5" /> High-Res PNG Ready
              </div>
            </div>
            <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 font-extrabold flex items-center justify-center shrink-0 border border-purple-100 shadow-2xs">
              <Sparkles className="w-5 h-5 text-purple-600" />
            </div>
          </div>
        </div>

        {/* ── TOP ACTION, SEARCH & FILTER BAR MATCHING WEBSITE THEME ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white border border-slate-200/80 p-3 sm:p-4 rounded-xl sm:rounded-2xl shadow-2xs">
          {/* Search Input on Left */}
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
              placeholder="Search by date, class, subject, or faculty..."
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

          {/* Filters & Dropdowns on Right */}
          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap">
            {/* Status Dropdown with Custom SelectDropdown */}
            <SelectDropdown
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val || "all");
                setPage(1);
              }}
              options={STATUS_OPTIONS}
              className="w-full sm:w-36"
              buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold transition hover:border-orange-400 shadow-2xs cursor-pointer"
            />

            {/* Date Range Start */}
            <div className="relative flex items-center">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                title="From Date"
                className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold transition hover:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 shadow-2xs cursor-pointer"
              />
            </div>

            {/* Date Range End */}
            <div className="relative flex items-center">
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                title="To Date"
                className="h-10 px-3 border border-slate-200 bg-white rounded-xl text-xs text-slate-700 font-bold transition hover:border-orange-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 shadow-2xs cursor-pointer"
              />
            </div>

            {/* Reset Filter Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                  setStartDate("");
                  setEndDate("");
                  setPage(1);
                }}
                className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-orange-600 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs"
                title="Clear all filters"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* ── SCHEDULES TABLE CONTAINER MATCHING WEBSITE THEME ── */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          {isLoading ? (
            <div className="py-20 flex items-center justify-center">
              <Loader />
            </div>
          ) : schedules.length === 0 ? (
            <div className="py-12">
              <EmptyState
                title="No Daily Schedules Found"
                description="Get started by creating your first daily timetable or reset your search filter."
                actionButton={
                  <button
                    onClick={() => navigate("/daily-schedule/create")}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs rounded-xl transition shadow-2xs cursor-pointer"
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
                  <th className="py-3.5 px-4 text-left">Date & Day</th>
                  <th className="py-3.5 px-4 text-center">Day Number</th>
                  <th className="py-3.5 px-4 text-center">Classes</th>
                  <th className="py-3.5 px-4 text-center">Total Strength</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-left">Created By</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-orange-50/20 transition-colors"
                  >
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
                        {item.dayNumber || "Day -"}
                      </span>
                    </td>

                    {/* Classes Count */}
                    <td className="py-3.5 px-4 text-center font-bold text-slate-800 text-xs sm:text-sm">
                      {item.rows?.length || 0} classes
                    </td>

                    {/* Total Strength */}
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-black text-slate-900 text-sm">
                        {item.totalStrength ||
                          (item.rows || []).reduce(
                            (acc, r) => acc + (Number(r.strength) || 0),
                            0
                          )}
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wide">
                        students
                      </span>
                    </td>

                    {/* Status Badge */}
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
                            item.status === "published"
                              ? "bg-emerald-500"
                              : "bg-amber-500"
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

                    {/* Actions matching other modules with rounded-xl buttons */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* View & Export Modal */}
                        <button
                          onClick={() => {
                            setSelectedSchedule(item);
                            setIsPreviewOpen(true);
                          }}
                          className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-orange-50 hover:border-orange-300 text-slate-600 hover:text-orange-600 flex items-center justify-center transition shadow-2xs cursor-pointer"
                          title="View Official Template & Export Image"
                        >
                          <Eye size={15} />
                        </button>

                        {/* Edit */}
                        <button
                          onClick={() => navigate(`/daily-schedule/edit/${item._id}`)}
                          className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-600 hover:text-blue-600 flex items-center justify-center transition shadow-2xs cursor-pointer"
                          title="Edit Schedule"
                        >
                          <Edit size={15} />
                        </button>

                        {/* Duplicate for next day */}
                        <button
                          onClick={() => handleOpenDuplicate(item)}
                          className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-600 hover:text-purple-600 flex items-center justify-center transition shadow-2xs cursor-pointer"
                          title="Duplicate / Clone Schedule"
                        >
                          <Copy size={15} />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={() => handleDelete(item._id, item.formattedDate)}
                          className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-600 hover:text-rose-600 flex items-center justify-center transition shadow-2xs cursor-pointer"
                          title="Delete Schedule"
                        >
                          <Trash2 size={15} className="text-rose-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-600">
              <div>
                Showing page <span className="font-bold text-slate-900">{page}</span> of{" "}
                <span className="font-bold text-slate-900">{totalPages}</span> (
                {totalCount} total schedules)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 transition font-bold shadow-2xs cursor-pointer"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 transition font-bold shadow-2xs cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODAL 1: PREVIEW & EXPORT MODAL ================= */}
      {isPreviewOpen && selectedSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[96vw] xl:max-w-[1450px] 2xl:max-w-[1550px] max-h-[94vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                  <Calendar size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base leading-tight">
                    Official Schedule View: {selectedSchedule.formattedDate}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {selectedSchedule.dayName} ({selectedSchedule.dayNumber || "Day -"})
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsPreviewOpen(false);
                  setSelectedSchedule(null);
                }}
                className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Render Template */}
            <div className="p-3 sm:p-5 overflow-y-auto overflow-x-auto flex-1 bg-slate-100/50">
              <ScheduleTemplateView
                schedule={selectedSchedule}
                onEdit={() => {
                  setIsPreviewOpen(false);
                  navigate(`/daily-schedule/edit/${selectedSchedule._id}`);
                }}
                isPreviewModal={true}
              />
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: DUPLICATE SCHEDULE MODAL ================= */}
      {duplicateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                  <Copy size={15} />
                </div>
                Duplicate Schedule
              </h3>
              <button
                onClick={() => setDuplicateTarget(null)}
                className="w-7 h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-600 font-medium">
              Clone classes and timings from{" "}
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
                  className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 hover:bg-white text-slate-800 transition shadow-2xs"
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
                  className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 hover:bg-white text-slate-800 transition shadow-2xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setDuplicateTarget(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDuplicating}
                  className="px-4 py-2 text-xs font-bold bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-2xs transition disabled:opacity-50 cursor-pointer"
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
