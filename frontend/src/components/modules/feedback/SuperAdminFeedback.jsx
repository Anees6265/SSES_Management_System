/* eslint-disable react/prop-types */
import { useState, useMemo, useEffect } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  Building2,
  Users,
  MessageSquare,
  Star,
  Search,
  X,
  Clock,
  Calendar,
  BookOpen,
  RotateCcw,
  GraduationCap,
  ListChecks,
  Plus,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  Check,
  RefreshCw,
} from "lucide-react";
import {
  MdBusiness,
  MdVisibility,
} from "react-icons/md";
import {
  useGetCurrentUserQuery,
  useGetAllDepartmentsQuery,
  useGetAllUsersQuery,
  useGetAdminFeedbackQuestionsQuery,
  useCreateFeedbackQuestionMutation,
  useUpdateFeedbackQuestionMutation,
  useDeleteFeedbackQuestionMutation,
  useReorderFeedbackQuestionsMutation,
  useGetAdminFeedbackSlotsQuery,
  useUpsertDepartmentFeedbackSlotMutation,
  useSyncFeedbackSlotsFromScheduleMutation,
  useRemoveDepartmentFeedbackSlotMutation,
  useCreateFeedbackSlotMutation,
  useUpdateFeedbackSlotMutation,
  useDeleteFeedbackSlotMutation,
  useGetAllAdminFeedbacksQuery,
  useUpdateAdminFeedbackMutation,
  useGetDepartmentStudentsForFeedbackQuery,
  useUpdateDepartmentStudentsFeedbackAccessMutation,
} from "../../../redux/api/authApi";
import { getFacultyCategory } from "../../../utils/facultyHelpers";
import { usePermissions } from "../../../hooks/usePermissions";
import Header from "../../shared/sidebar/Header";
import OrangeButton from "../../shared/sidebar/OrangeButton";
import CommonCard from "../settings/CommonCard";
import CommonTable from "../../shared/table/CommonTable";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import { buttonStyles } from "../../../styles/buttonStyles";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import SecurityHelmet from "../../shared/SecurityHelmet";
import { DeleteConfirmModal } from "../../shared/modal/DeleteConfirmModal";

const GENERAL_DEPT_ID = "__general_leadership__";

const minutesToTimeInput = (totalMins) => {
  const mins = Number(totalMins);
  if (Number.isNaN(mins)) return "10:00";
  const clamped = Math.max(0, Math.min(1439, Math.floor(mins)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
};

const timeInputToMinutes = (val = "") => {
  const [hh, mm] = String(val).split(":").map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return hh * 60 + mm;
};

const formatMinutes12h = (totalMins) => {
  const mins = Number(totalMins) || 0;
  const normalized = ((mins % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
};

const normalizeKey = (str = "") =>
  String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();

const getInitials = (name = "") =>
  name
    .split(" ")
    .map((n) => n[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "F";

const getAvatarGradient = (name = "") => {
  const charCodeSum = (name || "").split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const gradients = [
    "from-orange-500 to-amber-500",
    "from-amber-500 to-orange-600",
    "from-slate-700 to-slate-800",
    "from-orange-400 to-amber-400",
  ];
  return gradients[charCodeSum % gradients.length];
};

const getLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getFeedbackDateKey = (fb) => {
  if (fb?.feedbackDate && /^\d{4}-\d{2}-\d{2}/.test(String(fb.feedbackDate))) {
    return String(fb.feedbackDate).slice(0, 10);
  }
  if (fb?.createdAt) {
    const parsed = new Date(fb.createdAt);
    if (!isNaN(parsed.getTime())) return getLocalDateKey(parsed);
  }
  return "unknown";
};

const formatDateLabel = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(`${dateStr}T00:00:00`);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatSubmittedTime = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const doesFacultyMatchDepartment = (user, dept) => {
  if (!user || !dept) return false;
  const userDeptId = user.departmentId?._id || user.departmentId;
  if (userDeptId && String(userDeptId) === String(dept._id)) return true;

  const uDeptNorm = normalizeKey(user.department);
  if (!uDeptNorm) return false;

  const dNameNorm = normalizeKey(dept.name);
  const dCodeNorm = normalizeKey(dept.code);

  if (dNameNorm && uDeptNorm === dNameNorm) return true;
  if (dCodeNorm && uDeptNorm === dCodeNorm) return true;

  // Handle common alias pairs like BTech / SSEC
  if (
    (dNameNorm.includes("btech") || dNameNorm.includes("ssec")) &&
    (uDeptNorm.includes("btech") || uDeptNorm.includes("ssec"))
  ) {
    return true;
  }
  return false;
};

const doesFeedbackMatchFaculty = (fb, faculty) => {
  if (!fb || !faculty) return false;
  const fbTeacherId = fb.teacherId?._id || fb.teacherId;
  if (fbTeacherId && String(fbTeacherId) === String(faculty._id)) return true;

  const fbName = (fb.teacherId?.name || fb.teacherName || "").trim().toLowerCase();
  const facName = (faculty.name || "").trim().toLowerCase();
  return Boolean(fbName && facName && fbName === facName);
};

const QUESTION_PRESETS = [
  "Practical examples & real-world use cases",
  "Communication clarity & student engagement",
  "Punctuality, pace & syllabus coverage",
  "Doubt resolution & individual attention",
];

// ── Manage Feedback Questions View (Global or Department-Specific) ───────────
const ManageFeedbackQuestionsView = ({
  questions = [],
  departments = [],
  onCreateQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
  isMutating = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionText, setQuestionText] = useState("");
  const [questionActive, setQuestionActive] = useState(true);
  const [selectedDeptIds, setSelectedDeptIds] = useState([]);

  const activeCount = questions.filter((q) => q.isActive !== false).length;

  const deptNameById = useMemo(() => {
    const map = new Map();
    departments.forEach((d) => {
      if (d?._id) map.set(String(d._id), d.name || "Department");
    });
    return map;
  }, [departments]);

  const openAddDrawer = () => {
    setEditingQuestion(null);
    setQuestionText("");
    setQuestionActive(true);
    setSelectedDeptIds([]);
    setDrawerOpen(true);
  };

  const openEditDrawer = (q) => {
    setEditingQuestion(q);
    setQuestionText(q.text || "");
    setQuestionActive(q.isActive !== false);
    const qDeptIds = Array.isArray(q.departments)
      ? q.departments.map((d) => String(d?._id || d)).filter(Boolean)
      : [];
    setSelectedDeptIds(qDeptIds);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingQuestion(null);
    setQuestionText("");
    setQuestionActive(true);
    setSelectedDeptIds([]);
  };

  const toggleDepartmentSelection = (deptId) => {
    const idStr = String(deptId);
    setSelectedDeptIds((prev) =>
      prev.includes(idStr) ? prev.filter((id) => id !== idStr) : [...prev, idStr]
    );
  };

  const handleSaveDrawer = async () => {
    const trimmed = questionText.trim();
    if (trimmed.length < 3) {
      toast.error("Question must be at least 3 characters long.");
      return;
    }

    try {
      if (editingQuestion) {
        const editId = String(editingQuestion._id || editingQuestion.id);
        await onUpdateQuestion({
          id: editId,
          text: trimmed,
          isActive: questionActive,
          departments: selectedDeptIds,
        });
        toast.success("Question updated!");
      } else {
        await onCreateQuestion({
          text: trimmed,
          isActive: questionActive,
          departments: selectedDeptIds,
        });
        toast.success(
          selectedDeptIds.length > 0
            ? "Department-specific question added!"
            : "Question added for all departments!"
        );
      }
      closeDrawer();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || "Failed to save question.");
    }
  };

  const handleToggleActive = async (q) => {
    try {
      await onUpdateQuestion({
        id: String(q._id || q.id),
        isActive: q.isActive === false,
      });
    } catch (err) {
      toast.error(err?.data?.message || "Failed to update question status.");
    }
  };

  const handleDelete = async (qId) => {
    if (questions.length <= 1) {
      toast.error("At least 1 question must remain configured.");
      return;
    }
    try {
      await onDeleteQuestion(String(qId));
      toast.success("Question removed.");
    } catch (err) {
      toast.error(err?.data?.message || "Failed to delete question.");
    }
  };

  const handleMove = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const orderedIds = next.map((item) => String(item._id || item.id));
    try {
      await onReorderQuestions(orderedIds);
    } catch (err) {
      toast.error(err?.data?.message || "Failed to reorder questions.");
    }
  };

  return (
    <div className="space-y-5">
      {/* Info Banner + Actions */}
      <div className="bg-gradient-to-b from-white to-slate-50/20 border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 to-amber-500" />
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
                Faculty Evaluation Questions
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80">
                {activeCount} Active
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Assign questions globally to all departments or select one or more specific departments. Students only see questions configured for their selected faculty&apos;s department.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={openAddDrawer}
              disabled={isMutating}
              className={`${buttonStyles.primary} inline-flex items-center gap-1.5 h-9 px-4 text-xs disabled:opacity-60`}
            >
              <Plus size={15} />
              <span>Add Question</span>
            </button>
          </div>
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-2.5">
        {questions.map((q, idx) => {
          const qId = String(q._id || q.id);
          const isActive = q.isActive !== false;
          const qDepartments = Array.isArray(q.departments) ? q.departments : [];

          return (
            <div
              key={qId}
              className={`bg-white border rounded-2xl p-3.5 sm:p-4 shadow-2xs transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                isActive ? "border-gray-200" : "border-gray-200/70 bg-gray-50/60 opacity-75"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <span className="w-8 h-8 rounded-xl bg-orange-50 text-orange-700 border border-orange-200/80 font-black text-xs flex items-center justify-center shrink-0">
                  Q{idx + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs sm:text-sm font-semibold text-gray-800 break-words">
                    {q.text}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {qDepartments.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200/80">
                        <Building2 size={10} />
                        <span>All Departments</span>
                      </span>
                    ) : (
                      qDepartments.map((d) => {
                        const dId = String(d?._id || d);
                        const dLabel = d?.name || deptNameById.get(dId) || "Department";
                        return (
                          <span
                            key={dId}
                            className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80"
                          >
                            <Building2 size={10} />
                            <span>{dLabel}</span>
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 justify-end shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleToggleActive(q)}
                  disabled={isMutating}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                    isActive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                      : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                  }`}
                >
                  {isActive ? "Active" : "Disabled"}
                </button>

                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0 || isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
                  title="Move Up"
                  aria-label="Move question up"
                >
                  <ChevronUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === questions.length - 1 || isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
                  title="Move Down"
                  aria-label="Move question down"
                >
                  <ChevronDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => openEditDrawer(q)}
                  disabled={isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 cursor-pointer disabled:opacity-50"
                  title="Edit Question"
                  aria-label="Edit question"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(qId)}
                  disabled={isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                  title="Delete Question"
                  aria-label="Delete question"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Question Slide-Over Drawer (Matches Software Theme) */}
      <OrangeButton
        isOpen={drawerOpen}
        onClose={closeDrawer}
        panelTitle={editingQuestion ? "Edit Evaluation Question" : "Add Evaluation Question"}
        panelSubtitle={
          selectedDeptIds.length > 0
            ? `Applies only to selected department${selectedDeptIds.length > 1 ? "s" : ""}`
            : "Applied to all faculties across every department"
        }
        leftBtnText="Cancel"
        rightBtnText={editingQuestion ? "Update Question" : "Add Question"}
        onLeftClick={closeDrawer}
        onRightClick={handleSaveDrawer}
        drawerContent={
          <div className="space-y-5">
            {/* Target Departments (Single / Multiple / All) */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                  <Building2 size={13} className="text-orange-500" />
                  <span>Target Departments</span>
                </span>
                <span className="text-[10px] font-bold text-orange-600">
                  {selectedDeptIds.length === 0
                    ? "All Departments"
                    : `${selectedDeptIds.length} Selected`}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDeptIds([])}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    selectedDeptIds.length === 0
                      ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                      : "bg-white text-gray-700 border-gray-200 hover:border-orange-300 hover:bg-orange-50"
                  }`}
                >
                  {selectedDeptIds.length === 0 && <Check size={13} />}
                  <span>All Departments</span>
                </button>

                {departments.map((dept) => {
                  const deptId = String(dept._id);
                  const isSelected = selectedDeptIds.includes(deptId);
                  return (
                    <button
                      key={deptId}
                      type="button"
                      onClick={() => toggleDepartmentSelection(deptId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                          : "bg-white text-gray-700 border-gray-200 hover:border-orange-300 hover:bg-orange-50"
                      }`}
                    >
                      {isSelected && <Check size={13} />}
                      <span>{dept.name}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-gray-500 mt-1.5">
                {selectedDeptIds.length === 0
                  ? "This question will appear for faculties in all departments."
                  : `Applies only to faculties in: ${selectedDeptIds
                      .map((id) => deptNameById.get(id) || "Department")
                      .join(", ")}`}
              </p>
            </div>

            {/* Quick Suggestion Chips */}
            {!editingQuestion && (
              <div>
                <p className="text-xs font-bold text-gray-700 mb-2">
                  Quick Suggestions <span className="text-gray-400 font-normal">(click to use)</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUESTION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuestionText(preset)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold bg-orange-50/70 hover:bg-orange-100 text-orange-800 border border-orange-200/70 rounded-xl transition cursor-pointer text-left"
                    >
                      + {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Question Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="feedback-question-textarea"
                  className="block text-xs font-bold text-gray-700"
                >
                  Question / Evaluation Point <span className="text-rose-500">*</span>
                </label>
                <span className="text-[10px] font-semibold text-gray-400">
                  {questionText.length}/220
                </span>
              </div>
              <textarea
                id="feedback-question-textarea"
                rows={3}
                maxLength={220}
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder="Write the feedback question students will rate (1 to 5 stars)..."
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 bg-gray-50/60 focus:bg-white focus:border-orange-500 focus:outline-none transition resize-y"
              />
            </div>

            {/* Active Status */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-gray-800">Active for Students</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Students will see and rate this question during slot feedback
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQuestionActive((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  questionActive
                    ? "bg-emerald-500 text-white border-emerald-500 shadow-2xs"
                    : "bg-white text-gray-500 border-gray-200"
                }`}
              >
                {questionActive ? "Active" : "Disabled"}
              </button>
            </div>
          </div>
        }
      />
    </div>
  );
};

// ── Manage Lecture Slots & Fixed Feedback Windows View ───────────────────────
const ManageFeedbackSlotsView = ({
  departments = [],
  selectedDeptId = "",
  onSelectDeptId,
  slots = [],
  slotsMeta = {},
  isFetching = false,
  onUpsertOverride,
  onSyncFromSchedule,
  onRemoveSlot,
  onCreateSlot,
  onUpdateSlot,
  onDeleteSlot,
  isMutating = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [title, setTitle] = useState("");
  const [lectureStart, setLectureStart] = useState("10:00");
  const [lectureEnd, setLectureEnd] = useState("11:20");
  const [feedbackStart, setFeedbackStart] = useState("11:20");
  const [feedbackEnd, setFeedbackEnd] = useState("23:59");
  const [feedbackStartTouched, setFeedbackStartTouched] = useState(false);
  const [slotActive, setSlotActive] = useState(true);
  const [slotToDelete, setSlotToDelete] = useState(null);

  const selectedDepartmentObj = useMemo(
    () => departments.find((d) => String(d._id) === String(selectedDeptId)) || null,
    [departments, selectedDeptId]
  );

  const departmentFilterOptions = useMemo(
    () =>
      departments.map((d) => ({
        value: String(d._id),
        label: d.name,
      })),
    [departments]
  );

  const activeCount = slots.filter((s) => s.isActive !== false).length;
  const hasCustomOverrides = slots.some((s) => s.hasCustomOverride && s.source === "daily_schedule");
  const hasDeletedSlots = Boolean(slotsMeta?.hasDeletedSlots);
  const canResetToSchedule = hasCustomOverrides || hasDeletedSlots;
  const isEditingScheduleSlot = Boolean(editingSlot && editingSlot.source === "daily_schedule");

  const scheduleSourceLabel =
    slotsMeta?.scheduleSource === "today_schedule"
      ? `Synced from Today's Daily Schedule${slotsMeta?.scheduleDateFormatted ? ` (${slotsMeta.scheduleDateFormatted})` : ""}`
      : slotsMeta?.scheduleSource === "latest_schedule"
      ? `Synced from Latest Daily Schedule${slotsMeta?.scheduleDateFormatted ? ` (${slotsMeta.scheduleDateFormatted})` : ""}`
      : "Synced from Department Schedule Template";

  const openEditDrawer = (slot) => {
    setEditingSlot(slot);
    setTitle(slot.title || "");
    setLectureStart(minutesToTimeInput(slot.lectureStartMinutes));
    setLectureEnd(minutesToTimeInput(slot.lectureEndMinutes));
    setFeedbackStart(minutesToTimeInput(slot.feedbackStartMinutes));
    setFeedbackEnd(minutesToTimeInput(slot.feedbackEndMinutes));
    setFeedbackStartTouched(true);
    setSlotActive(slot.isActive !== false);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingSlot(null);
  };

  const handleLectureEndChange = (val) => {
    setLectureEnd(val);
    if (!feedbackStartTouched) {
      setFeedbackStart(val);
    }
  };

  const handleSaveDrawer = async () => {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      toast.error("Slot title must be at least 2 characters.");
      return;
    }

    const lecStartMins = timeInputToMinutes(lectureStart);
    const lecEndMins = timeInputToMinutes(lectureEnd);
    const fbStartMins = timeInputToMinutes(feedbackStart);
    const fbEndMins = timeInputToMinutes(feedbackEnd);

    if (
      lecStartMins === null ||
      lecEndMins === null ||
      fbStartMins === null ||
      fbEndMins === null
    ) {
      toast.error("Please select valid timings.");
      return;
    }

    if (lecEndMins <= lecStartMins) {
      toast.error("Lecture end time must be after lecture start time.");
      return;
    }

    if (fbEndMins <= fbStartMins) {
      toast.error("Feedback closing time must be after feedback opening time.");
      return;
    }

    try {
      if (editingSlot && editingSlot.source === "daily_schedule") {
        await onUpsertOverride({
          departmentId: selectedDeptId,
          key: editingSlot.key || editingSlot.id,
          title: trimmedTitle,
          lectureStartMinutes: editingSlot.lectureStartMinutes,
          lectureEndMinutes: editingSlot.lectureEndMinutes,
          feedbackStartMinutes: fbStartMins,
          feedbackEndMinutes: fbEndMins,
          isActive: slotActive,
          order: editingSlot.order ?? 0,
        });
        toast.success(`${trimmedTitle} feedback window updated!`);
      } else if (editingSlot && editingSlot._id) {
        await onUpdateSlot({
          id: String(editingSlot._id),
          title: trimmedTitle,
          lectureStartMinutes: lecStartMins,
          lectureEndMinutes: lecEndMins,
          feedbackStartMinutes: fbStartMins,
          feedbackEndMinutes: fbEndMins,
          isActive: slotActive,
        });
        toast.success(`${trimmedTitle} updated!`);
      } else {
        await onCreateSlot({
          departmentId: selectedDeptId,
          title: trimmedTitle,
          lectureStartMinutes: lecStartMins,
          lectureEndMinutes: lecEndMins,
          feedbackStartMinutes: fbStartMins,
          feedbackEndMinutes: fbEndMins,
          isActive: slotActive,
        });
        toast.success(`${trimmedTitle} created!`);
      }
      closeDrawer();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || "Failed to save slot.");
    }
  };

  const handleToggleActive = async (slot) => {
    const nextActive = slot.isActive === false;
    try {
      if (slot.source === "daily_schedule" || !slot._id) {
        await onUpsertOverride({
          departmentId: selectedDeptId,
          key: slot.key || slot.id,
          title: slot.title,
          lectureStartMinutes: slot.lectureStartMinutes,
          lectureEndMinutes: slot.lectureEndMinutes,
          feedbackStartMinutes: slot.feedbackStartMinutes,
          feedbackEndMinutes: slot.feedbackEndMinutes,
          isActive: nextActive,
          order: slot.order ?? 0,
        });
      } else {
        await onUpdateSlot({
          id: String(slot._id),
          isActive: nextActive,
        });
      }
    } catch (err) {
      toast.error(err?.data?.message || "Failed to update slot status.");
    }
  };

  const handleDeleteSlot = async (slot) => {
    if (!slot || !selectedDeptId || slots.length <= 1) return;
    try {
      const slotKey = String(slot.key || slot.id || "").trim();
      if (slotKey && onRemoveSlot) {
        await onRemoveSlot({ departmentId: selectedDeptId, key: slotKey });
      } else if (slot._id) {
        await onDeleteSlot(String(slot._id));
      }
      toast.success(`${slot.title || "Slot"} deleted.`);
      setSlotToDelete(null);
    } catch (err) {
      toast.error(err?.data?.message || "Failed to delete slot.");
    }
  };

  const handleSyncAll = async () => {
    if (!selectedDeptId) return;
    try {
      await onSyncFromSchedule(selectedDeptId);
      toast.success("Slots synced with Daily Schedule timings!");
    } catch (err) {
      toast.error(err?.data?.message || "Failed to sync from daily schedule.");
    }
  };

  const previewFbStart = timeInputToMinutes(feedbackStart);
  const previewFbEnd = timeInputToMinutes(feedbackEnd);

  return (
    <div className="space-y-5">
      {/* Info Banner + Department Filter */}
      <div className="bg-gradient-to-b from-white to-slate-50/20 border border-gray-200 rounded-2xl shadow-xs">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-t-2xl" />
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
                  Lecture Slots &amp; Fixed Feedback Windows
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80">
                  {activeCount} / {slots.length} Active
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                  <Calendar size={11} />
                  <span>{scheduleSourceLabel}</span>
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Slots and lecture timings are automatically fetched per department from Daily Schedule. By default, feedback opens after the 1st slot ends until 11:59 PM each day, and you can customize any slot&apos;s window below.
              </p>
            </div>

            {canResetToSchedule && (
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={handleSyncAll}
                  disabled={isMutating}
                  className={`${buttonStyles.secondary} inline-flex items-center gap-1.5 h-9 px-3.5 text-xs disabled:opacity-60`}
                >
                  <RefreshCw size={13} className="text-orange-500" />
                  <span>Reset to Schedule</span>
                </button>
              </div>
            )}
          </div>

          {/* Department Filter Row */}
          {departments.length > 0 && (
            <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-gray-500 flex items-center gap-1">
                  <Building2 size={13} className="text-orange-500" />
                  Filter by Department:
                </span>
                {selectedDepartmentObj && (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
                    {selectedDepartmentObj.name} · {slots.length} {slots.length === 1 ? "Slot" : "Slots"}
                  </span>
                )}
              </div>

              <SelectDropdown
                value={String(selectedDeptId || "")}
                onChange={(val) => val && onSelectDeptId(val)}
                options={departmentFilterOptions}
                placeholder="Select Department"
                align="right"
                usePortal={true}
                className="w-full sm:w-56"
                buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-800 font-bold transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Slots List */}
      <div className={`space-y-2.5 transition-opacity ${isFetching ? "opacity-60 pointer-events-none" : ""}`}>
        {slots.map((slot, idx) => {
          const slotRowKey = slot._id ? String(slot._id) : `${slot.key || slot.id}_${idx}`;
          const isActive = slot.isActive !== false;
          const isScheduleSynced = slot.source === "daily_schedule";

          return (
            <div
              key={slotRowKey}
              className={`bg-white border rounded-2xl p-3.5 sm:p-4 shadow-2xs transition flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                isActive ? "border-gray-200" : "border-gray-200/70 bg-gray-50/60 opacity-75"
              }`}
            >
              <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                <span className="w-9 h-9 rounded-xl bg-orange-50 text-orange-700 border border-orange-200/80 font-black text-xs flex items-center justify-center shrink-0">
                  #{idx + 1}
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold text-gray-900">{slot.title}</h3>
                    {isScheduleSynced ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
                        Daily Schedule
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200/80">
                        Extra Slot
                      </span>
                    )}
                    {slot.hasCustomOverride && isScheduleSynced && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80">
                        Custom Window
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80">
                      <Clock size={11} className="text-slate-500" />
                      Lecture: {formatMinutes12h(slot.lectureStartMinutes)} – {formatMinutes12h(slot.lectureEndMinutes)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                      <Clock size={11} className="text-emerald-600" />
                      Feedback Window: {formatMinutes12h(slot.feedbackStartMinutes)} – {formatMinutes12h(slot.feedbackEndMinutes)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 justify-end shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleToggleActive(slot)}
                  disabled={isMutating}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer disabled:opacity-50 ${
                    isActive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                      : "bg-gray-100 text-gray-500 border-gray-200 hover:bg-gray-200"
                  }`}
                >
                  {isActive ? "Active" : "Disabled"}
                </button>

                <button
                  type="button"
                  onClick={() => openEditDrawer(slot)}
                  disabled={isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 cursor-pointer disabled:opacity-50"
                  title="Edit Feedback Window"
                  aria-label="Edit slot feedback window"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setSlotToDelete(slot)}
                  disabled={isMutating || slots.length <= 1}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  title={
                    slots.length <= 1
                      ? "At least 1 slot must remain"
                      : `Delete ${slot.title}`
                  }
                  aria-label={`Delete ${slot.title}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Slot Slide-Over Drawer */}
      <OrangeButton
        isOpen={drawerOpen}
        onClose={closeDrawer}
        panelTitle={editingSlot ? `Edit ${editingSlot.title}` : "Add Extra Feedback Slot"}
        panelSubtitle={
          isEditingScheduleSlot
            ? "Lecture timing is synced from Daily Schedule; adjust the student feedback window below"
            : "Set lecture duration and fixed time window for student feedback"
        }
        leftBtnText="Cancel"
        rightBtnText={editingSlot ? "Update Window" : "Add Slot"}
        onLeftClick={closeDrawer}
        onRightClick={handleSaveDrawer}
        drawerContent={
          <div className="space-y-4">
            {/* Slot Name */}
            <div>
              <label
                htmlFor="feedback-slot-title"
                className="block text-xs font-bold text-gray-700 mb-1.5"
              >
                Slot Title <span className="text-rose-500">*</span>
              </label>
              <input
                id="feedback-slot-title"
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Slot 1"
                className="w-full h-10 border border-gray-200 rounded-xl px-3.5 text-sm text-gray-800 bg-gray-50/60 focus:bg-white focus:border-orange-500 focus:outline-none transition"
              />
            </div>

            {/* Lecture Time */}
            <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-gray-800">Lecture Timing</p>
                {isEditingScheduleSlot && (
                  <span className="text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/80 px-2 py-0.5 rounded-full">
                    From Daily Schedule
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                    Lecture Starts
                  </label>
                  <input
                    type="time"
                    value={lectureStart}
                    disabled={isEditingScheduleSlot}
                    onChange={(e) => setLectureStart(e.target.value)}
                    className="w-full h-9 border border-gray-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                    Lecture Ends
                  </label>
                  <input
                    type="time"
                    value={lectureEnd}
                    disabled={isEditingScheduleSlot}
                    onChange={(e) => handleLectureEndChange(e.target.value)}
                    className="w-full h-9 border border-gray-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none disabled:bg-gray-100 disabled:text-gray-500"
                  />
                </div>
              </div>
            </div>

            {/* Feedback Window Time */}
            <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/80 space-y-2.5">
              <div>
                <p className="text-xs font-bold text-orange-900">Allowed Feedback Time Window</p>
                <p className="text-[11px] text-orange-700/80 mt-0.5">
                  Example: If Slot 1 ends at 11:20 AM and Slot 2 starts at 12:00 PM, set window 11:20 AM to 12:00 PM.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Feedback Opens
                  </label>
                  <input
                    type="time"
                    value={feedbackStart}
                    onChange={(e) => {
                      setFeedbackStart(e.target.value);
                      setFeedbackStartTouched(true);
                    }}
                    className="w-full h-9 border border-orange-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Feedback Closes
                  </label>
                  <input
                    type="time"
                    value={feedbackEnd}
                    onChange={(e) => setFeedbackEnd(e.target.value)}
                    className="w-full h-9 border border-orange-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
              </div>

              {previewFbStart !== null && previewFbEnd !== null && previewFbEnd > previewFbStart && (
                <p className="text-[11px] font-bold text-emerald-700 bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  Allowed Window: {formatMinutes12h(previewFbStart)} to {formatMinutes12h(previewFbEnd)}
                </p>
              )}
            </div>

            {/* Active Status */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-gray-800">Active Slot</p>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Students can view and submit feedback for this slot when active
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotActive((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  slotActive
                    ? "bg-emerald-500 text-white border-emerald-500 shadow-2xs"
                    : "bg-white text-gray-500 border-gray-200"
                }`}
              >
                {slotActive ? "Active" : "Disabled"}
              </button>
            </div>
          </div>
        }
      />

      <DeleteConfirmModal
        isOpen={Boolean(slotToDelete)}
        onClose={() => !isMutating && setSlotToDelete(null)}
        onConfirm={() => handleDeleteSlot(slotToDelete)}
        title="Delete Feedback Slot"
        itemName={
          slotToDelete
            ? `${slotToDelete.title}${selectedDepartmentObj ? ` (${selectedDepartmentObj.name})` : ""} — ${formatMinutes12h(
                slotToDelete.lectureStartMinutes
              )} to ${formatMinutes12h(slotToDelete.lectureEndMinutes)}`
            : ""
        }
        message={
          slotToDelete?.source === "daily_schedule"
            ? 'Are you sure you want to delete this Daily Schedule slot for this department? Students in this department will no longer see it unless you click "Reset to Schedule".'
            : "Are you sure you want to permanently delete this extra feedback slot?"
        }
        confirmText="Delete Slot"
        isLoading={isMutating}
      />
    </div>
  );
};

// ── Level 3: Faculty Feedback Detail Page View ───────────────────────────────
const FacultyFeedbackView = ({
  faculty,
  feedbacks = [],
  slots = [],
  canEditFeedbacks = false,
  onUpdateFeedback,
  isUpdatingFeedback = false,
}) => {
  const [slotFilter, setSlotFilter] = useState("all");
  const [currentDayIndex, setCurrentDayIndex] = useState(0);
  const [editingFeedback, setEditingFeedback] = useState(null);
  const [editSubject, setEditSubject] = useState("");
  const [editQuestionRatings, setEditQuestionRatings] = useState([]);
  const [editOverallRating, setEditOverallRating] = useState(5);
  const [editFeedbackText, setEditFeedbackText] = useState("");

  useEffect(() => {
    setSlotFilter("all");
    setCurrentDayIndex(0);
    setEditingFeedback(null);
  }, [faculty?._id]);

  const openEditFeedbackDrawer = (fb) => {
    if (!canEditFeedbacks || !fb) return;
    setEditingFeedback(fb);
    setEditSubject(fb.subject || "");
    setEditFeedbackText(fb.feedback || "");
    setEditOverallRating(Number(fb.rating) || 5);
    setEditQuestionRatings(
      Array.isArray(fb.questionRatings)
        ? fb.questionRatings.map((qr) => ({
            questionId: String(qr.questionId),
            questionText: String(qr.questionText || ""),
            rating: Number(qr.rating) || 5,
          }))
        : []
    );
  };

  const closeEditFeedbackDrawer = () => {
    if (isUpdatingFeedback) return;
    setEditingFeedback(null);
  };

  const editFeedbackWordsCount = useMemo(
    () => (editFeedbackText ? editFeedbackText.trim().split(/\s+/).filter(Boolean).length : 0),
    [editFeedbackText]
  );

  const handleSaveEditedFeedback = async () => {
    if (!editingFeedback || !onUpdateFeedback || isUpdatingFeedback) return;
    const trimmedSubject = editSubject.trim();
    if (trimmedSubject.length < 2) {
      toast.error("Topic / Subject must be at least 2 characters.");
      return;
    }
    if (editFeedbackWordsCount > 100) {
      toast.error("Feedback cannot exceed 100 words.");
      return;
    }
    if (
      editQuestionRatings.length > 0 &&
      editQuestionRatings.some((qr) => !Number.isFinite(Number(qr.rating)) || qr.rating < 1 || qr.rating > 5)
    ) {
      toast.error("Please select a rating (1 to 5) for every question.");
      return;
    }
    try {
      await onUpdateFeedback({
        id: String(editingFeedback._id),
        subject: trimmedSubject,
        feedback: editFeedbackText.trim(),
        ...(editQuestionRatings.length > 0
          ? { questionRatings: editQuestionRatings }
          : { rating: Number(editOverallRating) || 5 }),
      });
      toast.success("Feedback updated successfully.");
      setEditingFeedback(null);
    } catch (err) {
      toast.error(err?.data?.message || "Failed to update feedback.");
    }
  };

  useEffect(() => {
    setCurrentDayIndex(0);
  }, [slotFilter]);

  const slotFilterOptions = useMemo(() => {
    const map = new Map();
    slots.forEach((s) => {
      const key = s.id || s.key;
      if (key) map.set(key, s.title || key);
    });
    feedbacks.forEach((fb) => {
      if (fb.slotId && !map.has(fb.slotId)) {
        map.set(fb.slotId, fb.slotTitle || fb.slotId);
      }
    });
    return [
      { value: "all", label: "All Slots" },
      ...Array.from(map.entries()).map(([value, label]) => ({ value, label })),
    ];
  }, [slots, feedbacks]);

  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter((item) => {
      if (slotFilter !== "all" && item.slotId !== slotFilter) return false;
      return true;
    });
  }, [feedbacks, slotFilter]);

  const dayPages = useMemo(() => {
    if (filteredFeedbacks.length === 0) return [];
    const todayDate = new Date();
    const todayKey = getLocalDateKey(todayDate);
    const yesterdayDate = new Date(todayDate);
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    const yesterdayKey = getLocalDateKey(yesterdayDate);

    const groupsMap = new Map();
    filteredFeedbacks.forEach((fb) => {
      const dateKey = getFeedbackDateKey(fb);
      if (!groupsMap.has(dateKey)) {
        groupsMap.set(dateKey, []);
      }
      groupsMap.get(dateKey).push(fb);
    });

    const sortedKeys = Array.from(groupsMap.keys()).sort((a, b) => {
      if (a === "unknown") return 1;
      if (b === "unknown") return -1;
      return b.localeCompare(a);
    });

    return sortedKeys.map((dateKey) => {
      const baseLabel = dateKey === "unknown" ? "Unknown Date" : formatDateLabel(dateKey);
      let label = baseLabel;
      let shortLabel = baseLabel;
      if (dateKey === todayKey) {
        label = `Today (${baseLabel})`;
        shortLabel = "Today";
      } else if (dateKey === yesterdayKey) {
        label = `Yesterday (${baseLabel})`;
        shortLabel = "Yesterday";
      }
      return {
        dateKey,
        label,
        shortLabel,
        items: groupsMap.get(dateKey) || [],
      };
    });
  }, [filteredFeedbacks]);

  const safeDayIndex = dayPages.length > 0 ? Math.min(currentDayIndex, dayPages.length - 1) : 0;
  const currentDayGroup = dayPages[safeDayIndex] || null;
  const visibleFeedbacks = currentDayGroup?.items || [];

  const hasActiveFilters = slotFilter !== "all";

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (slotFilter !== "all") {
      const slotLabel = slotFilterOptions.find((s) => s.value === slotFilter)?.label || slotFilter;
      chips.push({
        key: "slot",
        label: "Slot",
        value: slotFilter,
        displayValue: slotLabel,
        onRemove: () => setSlotFilter("all"),
      });
    }
    return chips;
  }, [slotFilter, slotFilterOptions]);

  const resetFilters = () => {
    setSlotFilter("all");
  };

  return (
    <div className="space-y-4">

      {/* Slot Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar size={13} className="text-orange-500" />
            <span>
              {currentDayGroup
                ? `${currentDayGroup.label} · ${visibleFeedbacks.length} ${
                    visibleFeedbacks.length === 1 ? "Feedback" : "Feedbacks"
                  }`
                : `Student Feedbacks (${filteredFeedbacks.length})`}
            </span>
          </p>
          {dayPages.length > 1 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
              Day {safeDayIndex + 1} of {dayPages.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap sm:flex-nowrap">
          <SelectDropdown
            value={slotFilter}
            onChange={(val) => setSlotFilter(val || "all")}
            options={slotFilterOptions}
            placeholder="All Slots"
            align="right"
            usePortal={true}
            className="w-full sm:w-44"
            buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-700 font-semibold transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
          />

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className={`${buttonStyles.outline} inline-flex h-9 w-full sm:w-auto px-3 items-center justify-center gap-1.5 text-xs shrink-0`}
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {activeFilterChips.length > 0 && (
        <ActiveFilterChips chips={activeFilterChips} onClearAll={resetFilters} />
      )}

      {/* Student Feedbacks Cards Grid */}
      {filteredFeedbacks.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={
            feedbacks.length === 0
              ? "No student feedback yet"
              : "No matching feedbacks"
          }
          subtitle={
            feedbacks.length === 0
              ? `Students haven't submitted any slot feedback for ${faculty.name} yet.`
              : "Try selecting a different slot filter."
          }
          actionText={hasActiveFilters ? "Reset Filters" : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {visibleFeedbacks.map((fb) => {
            const ratingNum = Number(fb.rating) || 5;
            return (
              <article
                key={fb._id}
                className="bg-white border border-gray-200 rounded-xl shadow-2xs overflow-hidden flex flex-col justify-between hover:border-orange-300 transition-colors"
              >
                <div className="h-1 w-full bg-gradient-to-r from-orange-500 to-amber-500" />
                <div className="p-3 flex-1 flex flex-col gap-2">
                  {/* Top Row: Student Identity + Overall Rating */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-gray-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-50 to-amber-100 border border-orange-200/70 text-orange-700 font-black text-[11px] flex items-center justify-center shrink-0">
                        {getInitials(fb.studentName || "Student")}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 truncate leading-tight">
                          {fb.studentName || "Student"}
                        </p>
                        {fb.studentLevel && (
                          <span className="inline-flex items-center px-1.5 py-0.5 mt-0.5 rounded-full text-[9.5px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80 leading-none">
                            {fb.studentLevel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200/80">
                        <Star size={11} className="fill-amber-400 text-amber-500" />
                        <span className="text-[11px] font-black text-amber-800">{ratingNum}/5</span>
                      </div>
                      {canEditFeedbacks && (
                        <button
                          type="button"
                          onClick={() => openEditFeedbackDrawer(fb)}
                          className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 transition cursor-pointer"
                          title="Edit Feedback"
                          aria-label="Edit student feedback"
                        >
                          <Pencil size={12} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Student Feedback Topic + Optional Comment */}
                  {(fb.subject || fb.feedback) && (
                    <div className="rounded-lg bg-orange-50/40 border border-orange-100/80 px-2.5 py-2 space-y-1">
                      {fb.subject && (
                        <div className="inline-flex items-center gap-1 text-[9.5px] font-bold text-orange-700 bg-white border border-orange-200/70 px-1.5 py-0.5 rounded">
                          <BookOpen size={9} />
                          <span>{fb.subject}</span>
                        </div>
                      )}
                      {fb.feedback && (
                        <p className="text-xs text-gray-800 leading-snug whitespace-pre-line">
                          {fb.feedback}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Question-wise Ratings List (Compact Divided Rows) */}
                  {Array.isArray(fb.questionRatings) && fb.questionRatings.length > 0 && (
                    <div className="rounded-lg bg-slate-50/70 border border-slate-200/70 divide-y divide-slate-200/60 overflow-hidden">
                      {fb.questionRatings.map((qr, qIdx) => (
                        <div
                          key={qr.questionId || qIdx}
                          className="flex items-start justify-between gap-2 px-2.5 py-1.5 text-[10.5px]"
                        >
                          <span className="text-gray-700 font-medium leading-snug min-w-0 flex-1 break-words">
                            <strong className="text-orange-600 mr-1">Q{qIdx + 1}.</strong>
                            {qr.questionText}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-700 bg-white border border-amber-200/70 px-1.5 py-0.5 rounded shrink-0">
                            <Star size={9} className="fill-amber-400 text-amber-500" />
                            {qr.rating}/5
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Footer: Slot + Date/Time */}
                  <div className="flex items-center justify-between gap-1.5 pt-2 mt-auto border-t border-gray-100 text-[10.5px] text-gray-500 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-semibold text-orange-700 bg-orange-50/80 border border-orange-100 px-2 py-0.5 rounded-md">
                      <Clock size={10} className="text-orange-500" />
                      <span>
                        {fb.slotTitle}
                        {fb.slotTime ? ` · ${fb.slotTime}` : ""}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 font-medium text-gray-400">
                      <Calendar size={10} />
                      <span>
                        {formatDateLabel(fb.feedbackDate)}
                        {fb.createdAt ? ` · ${formatSubmittedTime(fb.createdAt)}` : ""}
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Day-wise Pagination Controls */}
        {dayPages.length > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 shadow-2xs">
            <div className="text-xs text-slate-600 font-medium text-center sm:text-left">
              Showing{" "}
              <span className="font-bold text-slate-900">{currentDayGroup?.label}</span>{" "}
              ({visibleFeedbacks.length}{" "}
              {visibleFeedbacks.length === 1 ? "feedback" : "feedbacks"}) · Day{" "}
              <span className="font-bold text-orange-600">{safeDayIndex + 1}</span> of{" "}
              <span className="font-bold text-slate-900">{dayPages.length}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => setCurrentDayIndex(Math.max(0, safeDayIndex - 1))}
                disabled={safeDayIndex === 0}
                className={`${buttonStyles.secondary} inline-flex items-center gap-1 h-8 px-2.5 text-[11px] disabled:opacity-40 disabled:pointer-events-none`}
                title="Newer day"
              >
                <ChevronLeft size={14} />
                <span className="hidden sm:inline">Prev</span>
              </button>

              {dayPages.map((day, idx) => {
                const isActive = idx === safeDayIndex;
                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => setCurrentDayIndex(idx)}
                    className={`h-8 px-2.5 text-[11px] inline-flex items-center gap-1 ${
                      isActive ? buttonStyles.primary : buttonStyles.secondary
                    }`}
                    title={`${day.label} (${day.items.length} feedbacks)`}
                  >
                    <span>{idx + 1}</span>
                    <span className="hidden md:inline opacity-90 font-semibold">
                      · {day.shortLabel}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setCurrentDayIndex(Math.min(dayPages.length - 1, safeDayIndex + 1))}
                disabled={safeDayIndex >= dayPages.length - 1}
                className={`${buttonStyles.secondary} inline-flex items-center gap-1 h-8 px-2.5 text-[11px] disabled:opacity-40 disabled:pointer-events-none`}
                title="Older day"
              >
                <span className="hidden sm:inline">Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </>
      )}

      {/* Edit Student Feedback Drawer (Strictly Authorized Editors Only) */}
      {canEditFeedbacks && (
        <OrangeButton
          isOpen={Boolean(editingFeedback)}
          onClose={closeEditFeedbackDrawer}
          panelTitle="Edit Student Feedback"
          panelSubtitle={
            editingFeedback
              ? `${editingFeedback.studentName || "Student"}${
                  editingFeedback.studentLevel ? ` · ${editingFeedback.studentLevel}` : ""
                } — ${editingFeedback.slotTitle || ""}`
              : ""
          }
          leftBtnText="Cancel"
          rightBtnText={isUpdatingFeedback ? "Saving..." : "Save Changes"}
          onLeftClick={closeEditFeedbackDrawer}
          onRightClick={handleSaveEditedFeedback}
          drawerContent={
            editingFeedback && (
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="edit-feedback-subject"
                    className="block text-xs font-bold text-gray-700 mb-1.5"
                  >
                    Topic / Subject <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="edit-feedback-subject"
                    type="text"
                    maxLength={150}
                    value={editSubject}
                    onChange={(e) => setEditSubject(e.target.value)}
                    placeholder="Enter lecture topic / subject"
                    className="w-full h-10 border border-gray-200 rounded-xl px-3.5 text-sm text-gray-800 bg-gray-50/60 focus:bg-white focus:border-orange-500 focus:outline-none transition"
                  />
                </div>

                {editQuestionRatings.length > 0 ? (
                  <div className="space-y-2.5">
                    <label className="block text-xs font-bold text-gray-700">
                      Question-wise Ratings (1 to 5) <span className="text-rose-500">*</span>
                    </label>
                    <div className="space-y-2">
                      {editQuestionRatings.map((qr, qIdx) => (
                        <div
                          key={qr.questionId || qIdx}
                          className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2"
                        >
                          <p className="text-xs font-semibold text-gray-800 leading-snug">
                            <span className="text-orange-600 font-bold mr-1">Q{qIdx + 1}.</span>
                            {qr.questionText}
                          </p>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {[1, 2, 3, 4, 5].map((starVal) => {
                              const active = Number(qr.rating) === starVal;
                              return (
                                <button
                                  key={starVal}
                                  type="button"
                                  onClick={() =>
                                    setEditQuestionRatings((prev) =>
                                      prev.map((item, idx) =>
                                        idx === qIdx ? { ...item, rating: starVal } : item
                                      )
                                    )
                                  }
                                  className={`h-8 px-2.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1 cursor-pointer transition ${
                                    active
                                      ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                                      : "bg-white text-gray-700 border-gray-200 hover:border-orange-300"
                                  }`}
                                >
                                  <Star
                                    size={11}
                                    className={active ? "fill-white text-white" : "fill-amber-400 text-amber-500"}
                                  />
                                  <span>{starVal}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      Overall Rating (1 to 5) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                      {[1, 2, 3, 4, 5].map((starVal) => {
                        const active = Math.round(Number(editOverallRating)) === starVal;
                        return (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setEditOverallRating(starVal)}
                            className={`h-9 px-3 rounded-xl text-xs font-bold border inline-flex items-center gap-1 cursor-pointer transition ${
                              active
                                ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                                : "bg-white text-gray-700 border-gray-200 hover:border-orange-300"
                            }`}
                          >
                            <Star
                              size={12}
                              className={active ? "fill-white text-white" : "fill-amber-400 text-amber-500"}
                            />
                            <span>{starVal}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="edit-feedback-comment"
                      className="block text-xs font-bold text-gray-700"
                    >
                      Written Feedback (Optional)
                    </label>
                    <span
                      className={`text-[11px] font-semibold ${
                        editFeedbackWordsCount > 100 ? "text-rose-600" : "text-gray-400"
                      }`}
                    >
                      {editFeedbackWordsCount}/100 words
                    </span>
                  </div>
                  <textarea
                    id="edit-feedback-comment"
                    rows={4}
                    maxLength={2000}
                    value={editFeedbackText}
                    onChange={(e) => setEditFeedbackText(e.target.value)}
                    placeholder="Edit written feedback comment..."
                    className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 bg-gray-50/60 focus:bg-white focus:border-orange-500 focus:outline-none transition resize-y"
                  />
                </div>
              </div>
            )
          }
        />
      )}
    </div>
  );
};

// ── Department Students Selection Drawer (Grant Feedback Permission) ──────────
const ManageDepartmentStudentsDrawer = ({ isOpen, onClose, department }) => {
  const deptId = department?._id || "";
  const {
    data: deptStudentsRes,
    isLoading,
    isFetching,
  } = useGetDepartmentStudentsForFeedbackQuery(deptId, {
    skip: !deptId || !isOpen,
  });
  const [updateStudentsAccess, { isLoading: isSaving }] =
    useUpdateDepartmentStudentsFeedbackAccessMutation();

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [subLevelFilter, setSubLevelFilter] = useState("all");
  const [accessFilter, setAccessFilter] = useState("all");

  const students = useMemo(() => deptStudentsRes?.data || [], [deptStudentsRes?.data]);

  // Sync checkboxes whenever drawer opens or fresh department student list arrives
  useEffect(() => {
    if (!isOpen) return;
    const enabled = students
      .filter((s) => Boolean(s.canGiveFeedback))
      .map((s) => String(s._id));
    setSelectedIds(new Set(enabled));
  }, [isOpen, students]);

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery("");
    setLevelFilter("all");
    setSubLevelFilter("all");
    setAccessFilter("all");
  }, [isOpen, deptId]);

  const ftpStudents = useMemo(
    () => students.filter((s) => Boolean(s.isFTP)),
    [students]
  );

  const ftpSelectedCount = useMemo(
    () => ftpStudents.filter((s) => selectedIds.has(String(s._id))).length,
    [ftpStudents, selectedIds]
  );

  const areAllFtpSelected =
    ftpStudents.length > 0 && ftpSelectedCount === ftpStudents.length;

  const levelOptions = useMemo(() => {
    const unique = new Map();
    students.forEach((s) => {
      const lvlName = s.currentLevelId?.name;
      if (lvlName && !unique.has(lvlName)) {
        unique.set(lvlName, {
          value: lvlName,
          label: lvlName,
          order: s.currentLevelId?.order ?? 999,
        });
      }
    });
    const sorted = Array.from(unique.values()).sort((a, b) => a.order - b.order);
    const opts = [{ value: "all", label: "All Levels" }];
    if (ftpStudents.length > 0) {
      opts.push({ value: "__ftp__", label: `FTP (${ftpStudents.length})` });
    }
    return [...opts, ...sorted];
  }, [students, ftpStudents.length]);

  const subLevelOptions = useMemo(() => {
    const unique = new Map();
    students.forEach((s) => {
      if (levelFilter === "__ftp__" && !s.isFTP) return;
      if (levelFilter !== "all" && levelFilter !== "__ftp__") {
        if ((s.currentLevelId?.name || "") !== levelFilter) return;
      }
      const subName = s.currentSubLevelId?.name;
      if (subName && !unique.has(subName)) {
        unique.set(subName, {
          value: subName,
          label: subName,
          order: s.currentSubLevelId?.order ?? 999,
        });
      }
    });
    const sorted = Array.from(unique.values()).sort((a, b) => a.order - b.order);
    return [{ value: "all", label: "All Sub-Levels" }, ...sorted];
  }, [students, levelFilter]);

  const accessOptions = useMemo(
    () => [
      { value: "all", label: "All Students" },
      { value: "selected", label: "Selected Only" },
      { value: "unselected", label: "Not Selected" },
    ],
    []
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const isSelected = selectedIds.has(String(s._id));
      if (accessFilter === "selected" && !isSelected) return false;
      if (accessFilter === "unselected" && isSelected) return false;

      const lvlName = s.currentLevelId?.name || "";
      const subLvl = s.currentSubLevelId?.name || "";

      if (levelFilter === "__ftp__") {
        if (!s.isFTP) return false;
      } else if (levelFilter !== "all" && lvlName !== levelFilter) {
        return false;
      }

      if (subLevelFilter !== "all" && subLvl !== subLevelFilter) return false;

      if (q) {
        const fullName = `${s.firstName || ""} ${s.lastName || ""}`.toLowerCase();
        const ftpTag = s.isFTP ? `ftp ${s.ftpDomain || ""}`.toLowerCase() : "";
        if (
          !fullName.includes(q) &&
          !lvlName.toLowerCase().includes(q) &&
          !subLvl.toLowerCase().includes(q) &&
          !ftpTag.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [students, selectedIds, accessFilter, levelFilter, subLevelFilter, searchQuery]);

  const toggleStudent = (id) => {
    const key = String(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAllFtp = () => {
    if (ftpStudents.length === 0) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (areAllFtpSelected) {
        ftpStudents.forEach((s) => next.delete(String(s._id)));
      } else {
        ftpStudents.forEach((s) => next.add(String(s._id)));
      }
      return next;
    });
  };

  const filteredSelectedCount = useMemo(
    () => filteredStudents.filter((s) => selectedIds.has(String(s._id))).length,
    [filteredStudents, selectedIds]
  );

  const areAllFilteredSelected =
    filteredStudents.length > 0 && filteredSelectedCount === filteredStudents.length;

  const selectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredStudents.forEach((s) => next.add(String(s._id)));
      return next;
    });
  };

  const clearFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredStudents.forEach((s) => next.delete(String(s._id)));
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    if (filteredStudents.length === 0) return;
    if (areAllFilteredSelected) {
      clearFiltered();
    } else {
      selectAllFiltered();
    }
  };

  const handleSave = async () => {
    if (!deptId || isSaving) return;
    try {
      const res = await updateStudentsAccess({
        departmentId: deptId,
        selectedStudentIds: Array.from(selectedIds),
      }).unwrap();
      toast.success(res?.message || "Student feedback access updated!");
      onClose();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || "Failed to update student selection.");
    }
  };

  return (
    <OrangeButton
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm:max-w-2xl"
      panelTitle={`Select Students · ${department?.name || "Department"}`}
      panelSubtitle="Only selected students will see the Feedback page in Student Portal and submit faculty feedback."
      leftBtnText="Cancel"
      rightBtnText={isSaving ? "Saving..." : `Save Selection (${selectedIds.size})`}
      onLeftClick={onClose}
      onRightClick={handleSave}
      drawerContent={
        <div className="space-y-4">
          {/* Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-orange-50/70 border border-orange-200/80">
            <div className="flex items-center gap-2 text-xs">
              <UserCheck size={16} className="text-orange-600 shrink-0" />
              <span className="font-bold text-gray-800">
                {selectedIds.size} of {students.length} students enabled
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {ftpStudents.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAllFtp}
                  disabled={isLoading}
                  className={`px-2.5 py-1 text-[11px] disabled:opacity-50 ${
                    areAllFtpSelected
                      ? buttonStyles.primary
                      : `${buttonStyles.outline} bg-transparent`
                  }`}
                >
                  {areAllFtpSelected
                    ? `FTP Selected (${ftpStudents.length})`
                    : `Select FTP (${ftpStudents.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={toggleSelectAllFiltered}
                disabled={filteredStudents.length === 0 || isLoading}
                className={`px-2.5 py-1 text-[11px] disabled:opacity-50 ${
                  areAllFilteredSelected
                    ? buttonStyles.primary
                    : `${buttonStyles.outline} bg-transparent`
                }`}
              >
                {areAllFilteredSelected
                  ? `All Selected (${filteredStudents.length})`
                  : `Select All (${filteredStudents.length})`}
              </button>
              <button
                type="button"
                onClick={clearFiltered}
                disabled={filteredStudents.length === 0 || isLoading}
                className={`${buttonStyles.secondary} px-2.5 py-1 text-[11px] disabled:opacity-50`}
              >
                Clear Filtered
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="space-y-2">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student by name, level, sub-level, or FTP..."
                className="w-full h-9 pl-9 pr-8 text-xs bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white transition placeholder:text-gray-400 font-medium text-gray-800"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  aria-label="Clear student search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <SelectDropdown
                value={levelFilter}
                onChange={(val) => {
                  setLevelFilter(val || "all");
                  setSubLevelFilter("all");
                }}
                options={levelOptions}
                placeholder="All Levels"
                usePortal={false}
                className="w-full"
                buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-700 font-medium cursor-pointer hover:border-orange-400 focus:outline-none"
              />

              <SelectDropdown
                value={subLevelFilter}
                onChange={(val) => setSubLevelFilter(val || "all")}
                options={subLevelOptions}
                placeholder="All Sub-Levels"
                usePortal={false}
                className="w-full"
                buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-700 font-medium cursor-pointer hover:border-orange-400 focus:outline-none"
              />

              <SelectDropdown
                value={accessFilter}
                onChange={(val) => setAccessFilter(val || "all")}
                options={accessOptions}
                placeholder="All Students"
                usePortal={false}
                className="w-full"
                buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-700 font-medium cursor-pointer hover:border-orange-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Student List */}
          {isLoading || isFetching ? (
            <div className="space-y-2 py-2">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-14 rounded-xl bg-gray-100 animate-pulse"
                />
              ))}
            </div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No Students Found"
              subtitle={
                students.length === 0
                  ? "No active students are enrolled in this department."
                  : "Try adjusting your search or level filter."
              }
            />
          ) : (
            <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
              {filteredStudents.map((s) => {
                const sid = String(s._id);
                const checked = selectedIds.has(sid);
                const fullName = `${s.firstName || ""} ${s.lastName || ""}`.trim() || "Student";
                const levelLabel =
                  s.currentLevelId?.name && s.currentSubLevelId?.name
                    ? `${s.currentLevelId.name} (${s.currentSubLevelId.name})`
                    : s.currentLevelId?.name || s.currentSubLevelId?.name || "";

                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => toggleStudent(sid)}
                    className={`w-full flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-xl border text-left transition cursor-pointer ${
                      checked
                        ? "bg-emerald-50/50 border-emerald-300 shadow-2xs"
                        : "bg-white border-gray-200 hover:border-orange-300 hover:bg-orange-50/20"
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                      <span
                        className={`w-5 h-5 mt-0.5 sm:mt-0 rounded-md border flex items-center justify-center shrink-0 transition ${
                          checked
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "bg-white border-gray-300"
                        }`}
                      >
                        {checked && <Check size={13} strokeWidth={3} />}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                            {fullName}
                          </span>
                          {levelLabel && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80 shrink-0">
                              {levelLabel}
                            </span>
                          )}
                          {s.isFTP && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-50 text-violet-700 border border-violet-200/80 shrink-0">
                              FTP{s.ftpDomain ? ` · ${s.ftpDomain}` : ""}
                            </span>
                          )}
                        </div>
                        {s.subDepartmentId?.name && (
                          <p className="text-[11px] font-medium text-gray-400 truncate mt-0.5">
                            {s.subDepartmentId.name}
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                        checked
                          ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                          : "bg-gray-100 text-gray-500 border-gray-200"
                      }`}
                    >
                      {checked ? "Allowed" : "No Access"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      }
    />
  );
};

// ── Main SuperAdmin Feedback Page ────────────────────────────────────────────
export default function SuperAdminFeedback() {
  const navigate = useNavigate();
  const { hasPermission } = usePermissions();
  const authRole = useSelector((state) => state.auth?.role || state.auth?.user?.role);
  const { data: currentUserData, isLoading: currentUserLoading } = useGetCurrentUserQuery();
  const resolvedRole = normalizeKey(
    currentUserData?.user?.role || currentUserData?.role || authRole || localStorage.getItem("role")
  );
  const isSuperAdmin = resolvedRole === "superadmin";
  const canViewFeedback = isSuperAdmin || hasPermission("Page_Feedback", "read");

  const {
    data: departmentsData,
    isLoading: deptsLoading,
  } = useGetAllDepartmentsQuery(undefined, { skip: !canViewFeedback });
  const {
    data: usersData,
    isLoading: usersLoading,
  } = useGetAllUsersQuery(undefined, { skip: !canViewFeedback });
  const {
    data: questionsRes,
    isLoading: questionsLoading,
  } = useGetAdminFeedbackQuestionsQuery(undefined, { skip: !isSuperAdmin });
  const [selectedDeptId, setSelectedDeptId] = useState(null);
  const [slotDeptId, setSlotDeptId] = useState("");
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [isManagingQuestions, setIsManagingQuestions] = useState(false);
  const [isManagingSlots, setIsManagingSlots] = useState(false);
  const [studentAccessDrawerOpen, setStudentAccessDrawerOpen] = useState(false);

  const departments = useMemo(() => {
    const list = departmentsData?.data || [];
    return [...list].sort((a, b) => Number(b.isActive !== false) - Number(a.isActive !== false));
  }, [departmentsData]);

  const activeDepartments = useMemo(
    () => departments.filter((d) => d.isActive !== false),
    [departments]
  );

  const effectiveSlotDeptId = useMemo(() => {
    if (isManagingSlots) {
      if (slotDeptId && activeDepartments.some((d) => String(d._id) === String(slotDeptId))) {
        return slotDeptId;
      }
      if (selectedDeptId && selectedDeptId !== GENERAL_DEPT_ID) {
        return selectedDeptId;
      }
      return activeDepartments[0]?._id ? String(activeDepartments[0]._id) : "";
    }

    if (selectedDeptId && selectedDeptId !== GENERAL_DEPT_ID) {
      return selectedDeptId;
    }
    if (slotDeptId && activeDepartments.some((d) => String(d._id) === String(slotDeptId))) {
      return slotDeptId;
    }
    return activeDepartments[0]?._id ? String(activeDepartments[0]._id) : "";
  }, [isManagingSlots, slotDeptId, activeDepartments, selectedDeptId]);

  const {
    data: slotsRes,
    isLoading: slotsLoading,
    isFetching: slotsFetching,
  } = useGetAdminFeedbackSlotsQuery(effectiveSlotDeptId || undefined, {
    skip: !canViewFeedback || !effectiveSlotDeptId,
    refetchOnMountOrArgChange: true,
  });
  const {
    data: feedbacksRes,
    isLoading: feedbacksLoading,
    error: feedbacksError,
  } = useGetAllAdminFeedbacksQuery(undefined, {
    skip: !canViewFeedback,
    refetchOnMountOrArgChange: true,
  });

  const [createFeedbackQuestion, { isLoading: creatingQuestion }] = useCreateFeedbackQuestionMutation();
  const [updateFeedbackQuestion, { isLoading: updatingQuestion }] = useUpdateFeedbackQuestionMutation();
  const [deleteFeedbackQuestion, { isLoading: deletingQuestion }] = useDeleteFeedbackQuestionMutation();
  const [reorderFeedbackQuestions, { isLoading: reorderingQuestions }] = useReorderFeedbackQuestionsMutation();

  const [upsertDepartmentFeedbackSlot, { isLoading: upsertingSlot }] =
    useUpsertDepartmentFeedbackSlotMutation();
  const [syncFeedbackSlotsFromSchedule, { isLoading: syncingSlots }] =
    useSyncFeedbackSlotsFromScheduleMutation();
  const [removeDepartmentFeedbackSlot, { isLoading: removingSlot }] =
    useRemoveDepartmentFeedbackSlotMutation();
  const [createFeedbackSlot, { isLoading: creatingSlot }] = useCreateFeedbackSlotMutation();
  const [updateFeedbackSlot, { isLoading: updatingSlot }] = useUpdateFeedbackSlotMutation();
  const [deleteFeedbackSlot, { isLoading: deletingSlot }] = useDeleteFeedbackSlotMutation();
  const [updateAdminFeedback, { isLoading: updatingAdminFeedback }] = useUpdateAdminFeedbackMutation();

  const {
    data: deptStudentsSummaryRes,
  } = useGetDepartmentStudentsForFeedbackQuery(selectedDeptId, {
    skip: !isSuperAdmin || !selectedDeptId,
  });
  const selectedStudentsCount = deptStudentsSummaryRes?.selectedCount ?? 0;

  const questions = useMemo(() => questionsRes?.data || [], [questionsRes?.data]);
  const slots = useMemo(() => slotsRes?.data || [], [slotsRes?.data]);
  const allFeedbacks = useMemo(() => feedbacksRes?.data || [], [feedbacksRes?.data]);
  const canEditFeedbacks = Boolean(isSuperAdmin && feedbacksRes?.canEditFeedbacks);

  const isMutatingQuestions =
    creatingQuestion || updatingQuestion || deletingQuestion || reorderingQuestions;
  const isMutatingSlots =
    upsertingSlot || syncingSlots || removingSlot || creatingSlot || updatingSlot || deletingSlot;

  const activeUsers = useMemo(() => {
    const list = usersData?.users || [];
    return list.filter((u) => u.isActive !== false);
  }, [usersData]);

  // Build department cards with their faculties and student feedback metrics
  const departmentBuckets = useMemo(() => {
    const assignedUserIds = new Set();

    const buckets = departments.map((dept) => {
      const deptFaculties = activeUsers.filter((u) => {
        const matched = doesFacultyMatchDepartment(u, dept);
        if (matched) assignedUserIds.add(String(u._id));
        return matched;
      });

      const deptFeedbacks = [];
      const seenFbIds = new Set();

      deptFaculties.forEach((fac) => {
        allFeedbacks.forEach((fb) => {
          if (doesFeedbackMatchFaculty(fb, fac) && !seenFbIds.has(String(fb._id))) {
            seenFbIds.add(String(fb._id));
            deptFeedbacks.push(fb);
          }
        });
      });

      const avgRating =
        deptFeedbacks.length > 0
          ? (
            deptFeedbacks.reduce((sum, f) => sum + (Number(f.rating) || 5), 0) /
            deptFeedbacks.length
          ).toFixed(1)
          : null;

      return {
        _id: dept._id,
        name: dept.name,
        code: dept.code || "",
        universityName: dept.universityName || "",
        description: dept.description || "",
        headOfDepartment: dept.headOfDepartment || "",
        logo: dept.logo || "",
        isActive: dept.isActive !== false,
        faculties: deptFaculties,
        feedbacks: deptFeedbacks,
        avgRating,
      };
    });

    // Include central/general staff (SuperAdmin-only) so none are hidden
    if (isSuperAdmin) {
      const unassignedUsers = activeUsers.filter((u) => !assignedUserIds.has(String(u._id)));
      if (unassignedUsers.length > 0) {
        const genFeedbacks = [];
        const seenIds = new Set();
        unassignedUsers.forEach((fac) => {
          allFeedbacks.forEach((fb) => {
            if (doesFeedbackMatchFaculty(fb, fac) && !seenIds.has(String(fb._id))) {
              seenIds.add(String(fb._id));
              genFeedbacks.push(fb);
            }
          });
        });

        const avgRating =
          genFeedbacks.length > 0
            ? (
              genFeedbacks.reduce((sum, f) => sum + (Number(f.rating) || 5), 0) /
              genFeedbacks.length
            ).toFixed(1)
            : null;

        buckets.push({
          _id: GENERAL_DEPT_ID,
          name: "Central & Leadership",
          code: "GEN",
          universityName: "College Leadership & General Administration",
          description: "Chairman, CEO, Super Admins, and cross-department coordinators.",
          headOfDepartment: "",
          logo: "",
          isActive: true,
          faculties: unassignedUsers,
          feedbacks: genFeedbacks,
          avgRating,
        });
      }
    }

    return buckets;
  }, [departments, activeUsers, allFeedbacks, isSuperAdmin]);

  const selectedDept = useMemo(
    () => departmentBuckets.find((d) => String(d._id) === String(selectedDeptId)) || null,
    [departmentBuckets, selectedDeptId]
  );

  // Faculties for Level 2 with attached feedback counts & avg rating
  const filteredFaculties = useMemo(() => {
    if (!selectedDept) return [];

    return selectedDept.faculties
      .map((fac) => {
        const facFeedbacks = allFeedbacks.filter((fb) => doesFeedbackMatchFaculty(fb, fac));
        const totalPoints = facFeedbacks.reduce((sum, f) => sum + (Number(f.rating) || 5), 0);
        const maxPoints = facFeedbacks.length * 5;
        const avgNum = facFeedbacks.length > 0 ? totalPoints / facFeedbacks.length : 0;
        const avgRating = facFeedbacks.length > 0 ? avgNum.toFixed(1) : null;
        const ratingPct = maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
        return {
          ...fac,
          feedbacks: facFeedbacks,
          feedbackCount: facFeedbacks.length,
          totalPoints,
          maxPoints,
          avgNum,
          avgRating,
          ratingPct,
        };
      })
      .sort((a, b) => {
        if (b.avgNum !== a.avgNum) return b.avgNum - a.avgNum;
        if (b.feedbackCount !== a.feedbackCount) return b.feedbackCount - a.feedbackCount;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [selectedDept, allFeedbacks]);

  const facultyTableColumns = useMemo(
    () => [
      {
        key: "name",
        label: "Faculty Member",
        accessorFn: (row) => row.name || "",
        render: (fac) => {
          const cat = getFacultyCategory(fac);
          return (
            <div className="flex items-center gap-3 min-w-0">
              {fac.profileImage ? (
                <img
                  src={fac.profileImage}
                  alt={fac.name}
                  className="w-9 h-9 rounded-xl object-cover border border-slate-200/80 shrink-0 shadow-2xs"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-xl bg-gradient-to-br ${getAvatarGradient(
                    fac.name
                  )} text-white flex items-center justify-center text-xs font-black shrink-0 shadow-2xs`}
                >
                  {getInitials(fac.name)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                  {fac.name}
                </p>
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  {fac.position || cat.label || "Faculty Member"}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        key: "role",
        label: "Role",
        align: "center",
        accessorFn: (row) => getFacultyCategory(row).badgeLabel || "",
        render: (fac) => {
          const cat = getFacultyCategory(fac);
          return (
            <span
              className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${cat.color}`}
            >
              {cat.badgeLabel}
            </span>
          );
        },
      },
      {
        key: "avgRating",
        label: "Overall Rating",
        align: "center",
        accessorFn: (row) => Number(row.avgRating) || 0,
        render: (fac) => (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-orange-50/70 border border-orange-200/70">
            <Star
              size={13}
              className={fac.avgRating ? "fill-amber-400 text-amber-500" : "text-gray-300"}
            />
            <span className="text-xs font-black text-gray-800">
              {fac.avgRating ? `${fac.avgRating} / 5` : "0.0 / 5"}
            </span>
          </div>
        ),
      },
      {
        key: "feedbackCount",
        label: "Feedbacks",
        align: "center",
        accessorFn: (row) => Number(row.feedbackCount) || 0,
        render: (fac) => (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100/80 border border-slate-200/70 px-2.5 py-1 rounded-xl">
            <MessageSquare size={12} className="text-orange-500" />
            <span>
              {fac.feedbackCount} {fac.feedbackCount === 1 ? "Review" : "Reviews"}
            </span>
          </span>
        ),
      },
    ],
    []
  );

  const selectedFacultyFeedbacks = useMemo(() => {
    if (!selectedFaculty) return [];
    return allFeedbacks.filter((fb) => doesFeedbackMatchFaculty(fb, selectedFaculty));
  }, [selectedFaculty, allFeedbacks]);

  const selectedFacultyStats = useMemo(() => {
    const totalScore = selectedFacultyFeedbacks.reduce(
      (acc, f) => acc + (Number(f.rating) || 5),
      0
    );
    const maxScore = selectedFacultyFeedbacks.length * 5;
    const avgNum =
      selectedFacultyFeedbacks.length > 0
        ? totalScore / selectedFacultyFeedbacks.length
        : 0;
    return {
      totalScore,
      maxScore,
      avgNum,
      avgRating: selectedFacultyFeedbacks.length > 0 ? avgNum.toFixed(1) : null,
      ratingPct: maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0,
      count: selectedFacultyFeedbacks.length,
    };
  }, [selectedFacultyFeedbacks]);

  if (!canViewFeedback || feedbacksError?.status === 403) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (
    currentUserLoading ||
    deptsLoading ||
    usersLoading ||
    (isSuperAdmin && questionsLoading) ||
    (effectiveSlotDeptId && slotsLoading) ||
    feedbacksLoading
  ) {
    return (
      <>
        <SecurityHelmet title="Faculty Feedback - Admin Portal" />
        <Loader />
      </>
    );
  }

  const pageTitle = isManagingQuestions
    ? "Feedback Questions"
    : isManagingSlots
    ? "Feedback Slots"
    : selectedFaculty
    ? `${selectedFaculty.name} - Feedback`
    : selectedDept
    ? `${selectedDept.name} - Faculty Feedback`
    : "Faculty Feedback";

  return (
    <>
      <SecurityHelmet
        title={`${pageTitle} - Admin Portal`}
        description="Manage feedback questions, lecture slots, student permissions, and review faculty feedback securely."
      />
      <Header
        title={pageTitle}
        subtitle={
          isManagingQuestions
            ? "Set evaluation points applied to all faculties for student feedback"
            : isManagingSlots
            ? "Manage lecture timings and fixed feedback submission windows"
            : selectedFaculty
            ? `${selectedDept?.name || "Department"} · ${
                selectedFaculty.position || getFacultyCategory(selectedFaculty).label || "Faculty Member"
              }`
            : selectedDept
            ? undefined
            : "Select a department to view faculty profiles and student feedbacks"
        }
        showBack={true}
        onBack={() => {
          if (isManagingQuestions) {
            setIsManagingQuestions(false);
            return;
          }
          if (isManagingSlots) {
            setIsManagingSlots(false);
            return;
          }
          if (selectedFaculty) {
            setSelectedFaculty(null);
            return;
          }
          if (selectedDept) {
            setSelectedDeptId(null);
            return;
          }
          if (window.history.length > 1) {
            navigate(-1);
          } else {
            navigate("/");
          }
        }}
        actions={
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {selectedFaculty && !isManagingQuestions && !isManagingSlots ? (
              <div className="flex items-center gap-2 sm:gap-3 bg-slate-50/90 border border-slate-200/80 rounded-xl px-2.5 sm:px-3.5 py-1.5 sm:py-2 shrink-0">
                <div className="flex items-center gap-1 sm:gap-1.5">
                  <div className="hidden sm:flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((starIdx) => (
                      <Star
                        key={starIdx}
                        size={13}
                        className={
                          selectedFacultyStats.avgRating &&
                          starIdx <= Math.round(selectedFacultyStats.avgNum)
                            ? "fill-amber-400 text-amber-500"
                            : "text-gray-300"
                        }
                      />
                    ))}
                  </div>
                  <Star
                    size={13}
                    className={`sm:hidden ${
                      selectedFacultyStats.avgRating
                        ? "fill-amber-400 text-amber-500"
                        : "text-gray-300"
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-black text-gray-900">
                    {selectedFacultyStats.avgRating ? `${selectedFacultyStats.avgRating}/5` : "0.0/5"}
                  </span>
                </div>

                <span className="h-3.5 w-px bg-slate-200 hidden sm:inline-block" />

                <span className="text-[11px] font-semibold text-gray-500 hidden sm:inline">
                  {selectedFacultyStats.count > 0 ? (
                    <>
                      {selectedFacultyStats.totalScore}/{selectedFacultyStats.maxScore} pts{" "}
                      <span className="text-orange-600 font-bold">
                        ({selectedFacultyStats.ratingPct}%)
                      </span>
                    </>
                  ) : (
                    "No ratings yet"
                  )}
                </span>

                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
                  <MessageSquare size={11} />
                  <span>
                    {selectedFacultyStats.count}{" "}
                    <span className="hidden sm:inline">
                      {selectedFacultyStats.count === 1 ? "Feedback" : "Feedbacks"}
                    </span>
                  </span>
                </span>
              </div>
            ) : (
              isSuperAdmin && (
                <>
                  {selectedDept && !isManagingQuestions && !isManagingSlots && (
                    <button
                      type="button"
                      onClick={() => setStudentAccessDrawerOpen(true)}
                      className={`group hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 text-xs ${buttonStyles.outline}`}
                    >
                      <UserCheck size={15} className="shrink-0" />
                      <span>Select Students</span>
                      <span className="px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-700 group-hover:bg-white/20 group-hover:text-white text-[10px] transition-colors">
                        {selectedStudentsCount}
                      </span>
                    </button>
                  )}
                  {!isManagingQuestions && !isManagingSlots && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedDeptId && selectedDeptId !== GENERAL_DEPT_ID) {
                            setSlotDeptId(selectedDeptId);
                          }
                          setIsManagingSlots(true);
                        }}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 text-xs ${buttonStyles.secondary}`}
                      >
                        <Clock size={15} className="text-orange-500 shrink-0" />
                        <span>Feedback Slots</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-gray-100 text-gray-700 text-[10px]">
                          {slots.filter((s) => s.isActive !== false).length}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsManagingQuestions(true)}
                        className={`hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 text-xs ${buttonStyles.primary}`}
                      >
                        <ListChecks size={15} className="shrink-0" />
                        <span>Feedback Questions</span>
                        <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px]">
                          {questions.filter((q) => q.isActive !== false).length}
                        </span>
                      </button>
                    </>
                  )}
                </>
              )
            )}
          </div>
        }
      />

      <div className="px-3 sm:px-6 mt-3.5 sm:mt-6 pb-8 space-y-4 sm:space-y-5">
        {/* Mobile Quick Actions Bar (SuperAdmin only; keeps top Header clean on <1024px) */}
        {isSuperAdmin && !isManagingQuestions && !isManagingSlots && !selectedFaculty && (
          <div className="flex flex-wrap items-center gap-2 lg:hidden">
            {selectedDept && (
              <button
                type="button"
                onClick={() => setStudentAccessDrawerOpen(true)}
                className={`group flex-1 min-w-[calc(50%-0.25rem)] sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs ${buttonStyles.outline}`}
              >
                <UserCheck size={14} className="shrink-0" />
                <span className="truncate">Select Students</span>
                <span className="px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-700 group-hover:bg-white/20 group-hover:text-white text-[10px] shrink-0 transition-colors">
                  {selectedStudentsCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (selectedDeptId && selectedDeptId !== GENERAL_DEPT_ID) {
                  setSlotDeptId(selectedDeptId);
                }
                setIsManagingSlots(true);
              }}
              className={`flex-1 min-w-[calc(50%-0.25rem)] sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs ${buttonStyles.secondary}`}
            >
              <Clock size={14} className="text-orange-500 shrink-0" />
              <span className="truncate">Feedback Slots</span>
              <span className="px-1.5 py-0.2 rounded-full bg-gray-100 text-gray-700 text-[10px] shrink-0">
                {slots.filter((s) => s.isActive !== false).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsManagingQuestions(true)}
              className={`flex-1 min-w-full sm:min-w-0 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs ${buttonStyles.primary}`}
            >
              <ListChecks size={14} className="shrink-0" />
              <span className="truncate">Feedback Questions</span>
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px] shrink-0">
                {questions.filter((q) => q.isActive !== false).length}
              </span>
            </button>
          </div>
        )}
        {isSuperAdmin && isManagingQuestions ? (
          <ManageFeedbackQuestionsView
            questions={questions}
            departments={departments.filter((d) => d.isActive !== false)}
            isMutating={isMutatingQuestions}
            onCreateQuestion={(payload) => createFeedbackQuestion(payload).unwrap()}
            onUpdateQuestion={(payload) => updateFeedbackQuestion(payload).unwrap()}
            onDeleteQuestion={(id) => deleteFeedbackQuestion(id).unwrap()}
            onReorderQuestions={(orderedIds) => reorderFeedbackQuestions(orderedIds).unwrap()}
          />
        ) : isSuperAdmin && isManagingSlots ? (
          <ManageFeedbackSlotsView
            key={effectiveSlotDeptId}
            departments={activeDepartments}
            selectedDeptId={effectiveSlotDeptId}
            onSelectDeptId={(id) => setSlotDeptId(id)}
            slots={slots}
            slotsMeta={{
              scheduleSource: slotsRes?.scheduleSource,
              scheduleDateFormatted: slotsRes?.scheduleDateFormatted,
              departmentName: slotsRes?.departmentName,
              hasDeletedSlots: slotsRes?.hasDeletedSlots,
            }}
            isFetching={slotsFetching}
            isMutating={isMutatingSlots}
            onUpsertOverride={(payload) => upsertDepartmentFeedbackSlot(payload).unwrap()}
            onSyncFromSchedule={(deptId) => syncFeedbackSlotsFromSchedule(deptId).unwrap()}
            onRemoveSlot={(payload) => removeDepartmentFeedbackSlot(payload).unwrap()}
            onCreateSlot={(payload) => createFeedbackSlot(payload).unwrap()}
            onUpdateSlot={(payload) => updateFeedbackSlot(payload).unwrap()}
            onDeleteSlot={(id) => deleteFeedbackSlot(id).unwrap()}
          />
        ) : !selectedDept ? (
          /* ══════════════════════════════════════════════════════════════════
             LEVEL 1: DEPARTMENTS CARDS VIEW
             ══════════════════════════════════════════════════════════════════ */
          <>
            {/* Departments Cards Grid */}
            {departmentBuckets.length === 0 ? (
              <EmptyState
                icon={Building2}
                title="No Departments Found"
                subtitle="No academic departments are currently configured in the system."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
                {departmentBuckets.map((dept) => (
                  <CommonCard
                    key={dept._id}
                    icon={MdBusiness}
                    title={dept.name}
                    description={dept.description || ""}
                    status={dept.isActive}
                    logo={dept.logo}
                    infoItems={[
                      {
                        icon: <Users size={16} />,
                        label: "Faculties",
                        value: dept.faculties.length,
                      },
                      {
                        icon: <MessageSquare size={16} />,
                        label: "Feedbacks",
                        value: dept.feedbacks.length,
                      },
                    ]}
                    onView={() => setSelectedDeptId(dept._id)}
                  />
                ))}
              </div>
            )}
          </>
        ) : selectedFaculty ? (
          /* ══════════════════════════════════════════════════════════════════
             LEVEL 3: FACULTY FEEDBACK PAGE VIEW
             ══════════════════════════════════════════════════════════════════ */
          <FacultyFeedbackView
            faculty={selectedFaculty}
            feedbacks={selectedFacultyFeedbacks}
            slots={slots}
            canEditFeedbacks={canEditFeedbacks}
            onUpdateFeedback={(payload) => updateAdminFeedback(payload).unwrap()}
            isUpdatingFeedback={updatingAdminFeedback}
          />
        ) : (
          /* ══════════════════════════════════════════════════════════════════
             LEVEL 2: SELECTED DEPARTMENT FACULTIES TABLE
             ══════════════════════════════════════════════════════════════════ */
          <>
            {/* Faculty Data Table */}
            {filteredFaculties.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No Faculty Members Found"
                subtitle={`No active faculty members are currently assigned to ${selectedDept.name}.`}
                actionText="Back to Departments"
                onAction={() => setSelectedDeptId(null)}
              />
            ) : (
              <CommonTable
                columns={facultyTableColumns}
                data={filteredFaculties}
                pagination={true}
                rowsPerPage={10}
                selectable={false}
                showSno={true}
                exportable={false}
                editable={true}
                onRowClick={(fac) => setSelectedFaculty(fac)}
                actionButton={(fac) => (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFaculty(fac);
                    }}
                    className={`${buttonStyles.view} px-3 py-1.5 text-[11px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap`}
                  >
                    <MdVisibility size={14} />
                    <span>View Feedback</span>
                  </button>
                )}
              />
            )}
          </>
        )}
      </div>

      {/* Department Student Feedback Access Drawer (SuperAdmin only) */}
      {isSuperAdmin && (
        <ManageDepartmentStudentsDrawer
          isOpen={studentAccessDrawerOpen}
          onClose={() => setStudentAccessDrawerOpen(false)}
          department={selectedDept}
        />
      )}
    </>
  );
}
