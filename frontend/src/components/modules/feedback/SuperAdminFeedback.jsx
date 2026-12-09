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
  RefreshCw,
  GraduationCap,
  ListChecks,
  Plus,
  Pencil,
  Trash2,
  ChevronUp,
  ChevronDown,
  UserCheck,
  Check,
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
  useCreateFeedbackSlotMutation,
  useUpdateFeedbackSlotMutation,
  useDeleteFeedbackSlotMutation,
  useReorderFeedbackSlotsMutation,
  useGetAllAdminFeedbacksQuery,
  useGetDepartmentStudentsForFeedbackQuery,
  useUpdateDepartmentStudentsFeedbackAccessMutation,
} from "../../../redux/api/authApi";
import { getFacultyCategory } from "../../../utils/facultyHelpers";
import Header from "../../shared/sidebar/Header";
import OrangeButton from "../../shared/sidebar/OrangeButton";
import CommonCard from "../settings/CommonCard";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import EmptyState from "../../shared/empty-state/EmptyState";
import Loader from "../../shared/loader/Loader";
import SecurityHelmet from "../../shared/SecurityHelmet";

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

// ── Manage Feedback Questions View (Global for All Faculties) ────────────────
const ManageFeedbackQuestionsView = ({
  questions = [],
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

  const activeCount = questions.filter((q) => q.isActive !== false).length;

  const openAddDrawer = () => {
    setEditingQuestion(null);
    setQuestionText("");
    setQuestionActive(true);
    setDrawerOpen(true);
  };

  const openEditDrawer = (q) => {
    setEditingQuestion(q);
    setQuestionText(q.text || "");
    setQuestionActive(q.isActive !== false);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingQuestion(null);
    setQuestionText("");
    setQuestionActive(true);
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
        });
        toast.success("Question updated!");
      } else {
        await onCreateQuestion({
          text: trimmed,
          isActive: questionActive,
        });
        toast.success("Question added for all faculties!");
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
                Global Faculty Evaluation Questions
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80">
                {activeCount} Active
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Questions configured here automatically apply to all faculties across every department. Students rate each faculty on these points (1–5 stars).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
            <button
              type="button"
              onClick={openAddDrawer}
              disabled={isMutating}
              className="inline-flex items-center gap-1.5 h-9 px-4 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 disabled:opacity-60"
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
                <p className="text-xs sm:text-sm font-semibold text-gray-800 break-words">
                  {q.text}
                </p>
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
        panelSubtitle="Applied to all faculties across every department"
        leftBtnText="Cancel"
        rightBtnText={editingQuestion ? "Update Question" : "Add Question"}
        onLeftClick={closeDrawer}
        onRightClick={handleSaveDrawer}
        drawerContent={
          <div className="space-y-5">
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
  slots = [],
  onCreateSlot,
  onUpdateSlot,
  onDeleteSlot,
  onReorderSlots,
  isMutating = false,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState(null);
  const [title, setTitle] = useState("");
  const [lectureStart, setLectureStart] = useState("10:00");
  const [lectureEnd, setLectureEnd] = useState("11:20");
  const [feedbackStart, setFeedbackStart] = useState("11:20");
  const [feedbackEnd, setFeedbackEnd] = useState("12:00");
  const [feedbackStartTouched, setFeedbackStartTouched] = useState(false);
  const [slotActive, setSlotActive] = useState(true);

  const activeCount = slots.filter((s) => s.isActive !== false).length;

  const openAddDrawer = () => {
    setEditingSlot(null);
    setTitle(`Slot ${slots.length + 1}`);
    const lastSlot = slots[slots.length - 1];
    const startMins = lastSlot ? Math.min(1380, lastSlot.lectureEndMinutes + 20) : 10 * 60;
    const endMins = Math.min(1420, startMins + 80);
    const fbEndMins = Math.min(1439, endMins + 30);

    setLectureStart(minutesToTimeInput(startMins));
    setLectureEnd(minutesToTimeInput(endMins));
    setFeedbackStart(minutesToTimeInput(endMins));
    setFeedbackEnd(minutesToTimeInput(fbEndMins));
    setFeedbackStartTouched(false);
    setSlotActive(true);
    setDrawerOpen(true);
  };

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
      const payload = {
        title: trimmedTitle,
        lectureStartMinutes: lecStartMins,
        lectureEndMinutes: lecEndMins,
        feedbackStartMinutes: fbStartMins,
        feedbackEndMinutes: fbEndMins,
        isActive: slotActive,
      };

      if (editingSlot) {
        await onUpdateSlot({ id: String(editingSlot._id), ...payload });
        toast.success(`${trimmedTitle} updated!`);
      } else {
        await onCreateSlot(payload);
        toast.success(`${trimmedTitle} created!`);
      }
      closeDrawer();
    } catch (err) {
      toast.error(err?.data?.message || err?.message || "Failed to save slot.");
    }
  };

  const handleToggleActive = async (slot) => {
    try {
      await onUpdateSlot({
        id: String(slot._id),
        isActive: slot.isActive === false,
      });
    } catch (err) {
      toast.error(err?.data?.message || "Failed to update slot status.");
    }
  };

  const handleDelete = async (slotId) => {
    if (slots.length <= 1) {
      toast.error("At least 1 lecture slot must remain configured.");
      return;
    }
    try {
      await onDeleteSlot(String(slotId));
      toast.success("Slot removed.");
    } catch (err) {
      toast.error(err?.data?.message || "Failed to delete slot.");
    }
  };

  const handleMove = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= slots.length) return;
    const next = [...slots];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    const orderedIds = next.map((s) => String(s._id));
    try {
      await onReorderSlots(orderedIds);
    } catch (err) {
      toast.error(err?.data?.message || "Failed to reorder slots.");
    }
  };

  const previewFbStart = timeInputToMinutes(feedbackStart);
  const previewFbEnd = timeInputToMinutes(feedbackEnd);

  return (
    <div className="space-y-5">
      {/* Info Banner + Add Slot Action */}
      <div className="bg-gradient-to-b from-white to-slate-50/20 border border-gray-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 to-amber-500" />
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
                Lecture Slots & Fixed Feedback Windows
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200/80">
                {activeCount} Active
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Students can submit feedback for each slot only between its configured Feedback Open and Close time (between the end of one slot and start of the next).
            </p>
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            disabled={isMutating}
            className="inline-flex items-center gap-1.5 h-9 px-4 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95 shrink-0 self-start sm:self-center disabled:opacity-60"
          >
            <Plus size={15} />
            <span>Add Slot</span>
          </button>
        </div>
      </div>

      {/* Slots List */}
      <div className="space-y-2.5">
        {slots.map((slot, idx) => {
          const sid = String(slot._id);
          const isActive = slot.isActive !== false;

          return (
            <div
              key={sid}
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
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0 || isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
                  title="Move Up"
                  aria-label="Move slot up"
                >
                  <ChevronUp size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === slots.length - 1 || isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100 disabled:opacity-35 cursor-pointer"
                  title="Move Down"
                  aria-label="Move slot down"
                >
                  <ChevronDown size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => openEditDrawer(slot)}
                  disabled={isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:text-orange-600 hover:border-orange-300 hover:bg-orange-50 cursor-pointer disabled:opacity-50"
                  title="Edit Slot"
                  aria-label="Edit slot"
                >
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(sid)}
                  disabled={isMutating}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                  title="Delete Slot"
                  aria-label="Delete slot"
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
        panelTitle={editingSlot ? `Edit ${editingSlot.title}` : "Add Feedback Slot"}
        panelSubtitle="Set lecture duration and fixed time window for student feedback"
        leftBtnText="Cancel"
        rightBtnText={editingSlot ? "Update Slot" : "Add Slot"}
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
              <p className="text-xs font-bold text-gray-800">Lecture Timing</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                    Lecture Starts
                  </label>
                  <input
                    type="time"
                    value={lectureStart}
                    onChange={(e) => setLectureStart(e.target.value)}
                    className="w-full h-9 border border-gray-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-500 mb-1">
                    Lecture Ends
                  </label>
                  <input
                    type="time"
                    value={lectureEnd}
                    onChange={(e) => handleLectureEndChange(e.target.value)}
                    className="w-full h-9 border border-gray-200 rounded-xl px-3 text-xs font-semibold text-gray-800 bg-white focus:border-orange-500 focus:outline-none"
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
    </div>
  );
};

// ── Level 3: Faculty Feedback Detail Page View ───────────────────────────────
const FacultyFeedbackView = ({
  faculty,
  departmentName = "",
  feedbacks = [],
  slots = [],
}) => {
  const [slotFilter, setSlotFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setSlotFilter("all");
    setSearchQuery("");
  }, [faculty?._id]);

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
    const q = searchQuery.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (slotFilter !== "all" && item.slotId !== slotFilter) return false;
      if (q) {
        const sName = (item.studentName || "").toLowerCase();
        const sLvl = (item.studentLevel || "").toLowerCase();
        const fText = (item.feedback || "").toLowerCase();
        const subj = (item.subject || "").toLowerCase();
        const sTitle = (item.slotTitle || "").toLowerCase();
        if (
          !sName.includes(q) &&
          !sLvl.includes(q) &&
          !fText.includes(q) &&
          !subj.includes(q) &&
          !sTitle.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [feedbacks, slotFilter, searchQuery]);

  const totalScore = useMemo(
    () => feedbacks.reduce((acc, f) => acc + (Number(f.rating) || 5), 0),
    [feedbacks]
  );
  const maxScore = feedbacks.length * 5;
  const avgNum = feedbacks.length > 0 ? totalScore / feedbacks.length : 0;
  const avgRating = feedbacks.length > 0 ? avgNum.toFixed(1) : null;
  const ratingPct = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  const hasActiveFilters = slotFilter !== "all" || Boolean(searchQuery.trim());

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
    if (searchQuery.trim()) {
      chips.push({
        key: "search",
        label: "Search",
        value: searchQuery,
        displayValue: `"${searchQuery.trim()}"`,
        onRemove: () => setSearchQuery(""),
      });
    }
    return chips;
  }, [slotFilter, searchQuery, slotFilterOptions]);

  const resetFilters = () => {
    setSlotFilter("all");
    setSearchQuery("");
  };

  const cat = getFacultyCategory(faculty);

  return (
    <div className="space-y-5">
      {/* Faculty Profile & Cumulative Rating Summary Card */}
      <div className="bg-gradient-to-b from-white to-slate-50/20 border border-gray-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-orange-500 to-amber-500" />
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Left: Faculty Profile */}
          <div className="flex items-center gap-3 min-w-0">
            {faculty.profileImage ? (
              <img
                src={faculty.profileImage}
                alt={faculty.name}
                className="w-11 h-11 rounded-xl object-cover border border-slate-200/80 shrink-0 shadow-2xs"
              />
            ) : (
              <div
                className={`w-11 h-11 rounded-xl bg-gradient-to-br ${getAvatarGradient(
                  faculty.name
                )} text-white flex items-center justify-center text-sm font-black shrink-0 shadow-2xs`}
              >
                {getInitials(faculty.name)}
              </div>
            )}

            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight truncate">
                  {faculty.name}
                </h2>
                <span
                  className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${cat.color}`}
                >
                  {cat.badgeLabel}
                </span>
                {departmentName && (
                  <span className="text-[9px] font-bold text-gray-500 bg-slate-100 border border-slate-200/70 px-2 py-0.5 rounded-full">
                    {departmentName}
                  </span>
                )}
              </div>

              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                <span className="truncate">{faculty.position || cat.label || "Faculty Member"}</span>
              </p>
            </div>
          </div>

          {/* Right: Compact Cumulative Rating Strip */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 bg-slate-50/80 border border-slate-200/80 rounded-xl px-3 py-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <Star
                    key={starIdx}
                    size={13}
                    className={
                      avgRating && starIdx <= Math.round(avgNum)
                        ? "fill-amber-400 text-amber-500"
                        : "text-gray-300"
                    }
                  />
                ))}
              </div>
              <span className="text-sm font-black text-gray-900 ml-0.5">
                {avgRating ? `${avgRating}/5` : "0.0/5"}
              </span>
            </div>

            <span className="h-3.5 w-px bg-slate-200 hidden sm:inline-block" />

            <span className="text-[11px] font-semibold text-gray-500">
              {feedbacks.length > 0 ? (
                <>
                  {totalScore}/{maxScore} pts{" "}
                  <span className="text-orange-600 font-bold">({ratingPct}%)</span>
                </>
              ) : (
                "No ratings yet"
              )}
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
              <MessageSquare size={11} />
              <span>
                {feedbacks.length} {feedbacks.length === 1 ? "Feedback" : "Feedbacks"}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Search & Slot Filter Toolbar */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <search className="relative flex-1 max-w-full md:max-w-md">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by student, subject, slot, or feedback..."
              className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/10 transition placeholder:text-gray-400 font-medium text-gray-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-100 cursor-pointer"
                aria-label="Clear feedback search"
              >
                <X size={15} />
              </button>
            )}
          </search>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap sm:flex-nowrap">
            <SelectDropdown
              value={slotFilter}
              onChange={(val) => setSlotFilter(val || "all")}
              options={slotFilterOptions}
              placeholder="All Slots"
              align="right"
              className="w-full sm:w-44"
              buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 w-full sm:w-auto px-3 items-center justify-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-xl border border-orange-200/80 transition cursor-pointer shrink-0"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}
          </div>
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
              : "Try adjusting your search query or slot filter."
          }
          actionText={hasActiveFilters ? "Reset Filters" : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-5">
          {filteredFeedbacks.map((fb) => {
            const ratingNum = Number(fb.rating) || 5;
            return (
              <article
                key={fb._id}
                className="bg-white border border-gray-200 rounded-2xl shadow-xs overflow-hidden flex flex-col justify-between hover:border-orange-300 transition-colors"
              >
                <div className="h-1 w-full bg-gradient-to-r from-orange-500 to-amber-500" />
                <div className="p-4 flex-1 flex flex-col gap-3">
                  {/* Top Row: Student Identity + Overall Rating */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-50 to-amber-100 border border-orange-200/70 text-orange-700 font-black text-xs flex items-center justify-center shrink-0">
                        {getInitials(fb.studentName || "Student")}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                          {fb.studentName || "Student"}
                        </p>
                        {fb.studentLevel && (
                          <span className="inline-flex items-center px-2 py-0.5 mt-0.5 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200/80">
                            {fb.studentLevel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/80 shrink-0">
                      <Star size={13} className="fill-amber-400 text-amber-500" />
                      <span className="text-xs font-black text-amber-800">{ratingNum} / 5</span>
                    </div>
                  </div>

                  {/* Student Feedback Comment (+ Optional Subject) */}
                  <div className="rounded-xl bg-orange-50/40 border border-orange-100/80 px-3.5 py-2.5 space-y-1.5">
                    {fb.subject && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-white border border-orange-200/70 px-2 py-0.5 rounded-md">
                        <BookOpen size={10} />
                        <span>{fb.subject}</span>
                      </div>
                    )}
                    <p className="text-xs sm:text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                      {fb.feedback}
                    </p>
                  </div>

                  {/* Question-wise Ratings List (Clean Divided Rows) */}
                  {Array.isArray(fb.questionRatings) && fb.questionRatings.length > 0 && (
                    <div className="rounded-xl bg-slate-50/70 border border-slate-200/70 divide-y divide-slate-200/60 overflow-hidden">
                      {fb.questionRatings.map((qr, qIdx) => (
                        <div
                          key={qr.questionId || qIdx}
                          className="flex items-start sm:items-center justify-between gap-2.5 px-3 py-2 text-[11px]"
                        >
                          <span className="text-gray-700 font-medium leading-snug min-w-0 flex-1 break-words">
                            <strong className="text-orange-600 mr-1.5">Q{qIdx + 1}.</strong>
                            {qr.questionText}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-amber-700 bg-white border border-amber-200/70 px-1.5 py-0.5 rounded-md shrink-0 self-start sm:self-center">
                            <Star size={10} className="fill-amber-400 text-amber-500" />
                            {qr.rating}/5
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Footer: Slot + Date/Time */}
                  <div className="flex items-center justify-between gap-2 pt-2.5 mt-auto border-t border-gray-100 text-[11px] text-gray-500 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-orange-700 bg-orange-50/80 border border-orange-100 px-2.5 py-1 rounded-lg">
                      <Clock size={11} className="text-orange-500" />
                      <span>
                        {fb.slotTitle}
                        {fb.slotTime ? ` · ${fb.slotTime}` : ""}
                      </span>
                    </span>

                    <span className="inline-flex items-center gap-1 font-medium text-gray-400">
                      <Calendar size={11} />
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
                  className={`px-2.5 py-1 text-[11px] font-bold border rounded-lg transition cursor-pointer disabled:opacity-50 ${
                    areAllFtpSelected
                      ? "bg-violet-600 text-white border-violet-600 shadow-2xs"
                      : "bg-violet-50 text-violet-700 border-violet-200 hover:bg-violet-100"
                  }`}
                >
                  {areAllFtpSelected
                    ? `FTP Selected (${ftpStudents.length})`
                    : `Select FTP (${ftpStudents.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={selectAllFiltered}
                disabled={filteredStudents.length === 0 || isLoading}
                className="px-2.5 py-1 text-[11px] font-bold text-orange-700 bg-white hover:bg-orange-100 border border-orange-200 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                Select All ({filteredStudents.length})
              </button>
              <button
                type="button"
                onClick={clearFiltered}
                disabled={filteredStudents.length === 0 || isLoading}
                className="px-2.5 py-1 text-[11px] font-bold text-gray-600 bg-white hover:bg-gray-100 border border-gray-200 rounded-lg transition cursor-pointer disabled:opacity-50"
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
  const authRole = useSelector((state) => state.auth?.role || state.auth?.user?.role);
  const { data: currentUserData, isLoading: currentUserLoading } = useGetCurrentUserQuery();
  const resolvedRole = normalizeKey(
    currentUserData?.user?.role || currentUserData?.role || authRole || localStorage.getItem("role")
  );
  const isSuperAdmin = resolvedRole === "superadmin";

  const {
    data: departmentsData,
    isLoading: deptsLoading,
    isFetching: deptsFetching,
    refetch: refetchDepts,
  } = useGetAllDepartmentsQuery(undefined, { skip: !isSuperAdmin });
  const {
    data: usersData,
    isLoading: usersLoading,
    isFetching: usersFetching,
    refetch: refetchUsers,
  } = useGetAllUsersQuery(undefined, { skip: !isSuperAdmin });
  const {
    data: questionsRes,
    isLoading: questionsLoading,
    isFetching: questionsFetching,
    refetch: refetchQuestions,
  } = useGetAdminFeedbackQuestionsQuery(undefined, { skip: !isSuperAdmin });
  const {
    data: slotsRes,
    isLoading: slotsLoading,
    isFetching: slotsFetching,
    refetch: refetchSlots,
  } = useGetAdminFeedbackSlotsQuery(undefined, { skip: !isSuperAdmin });
  const {
    data: feedbacksRes,
    isLoading: feedbacksLoading,
    isFetching: feedbacksFetching,
    error: feedbacksError,
    refetch: refetchFeedbacks,
  } = useGetAllAdminFeedbacksQuery(undefined, { skip: !isSuperAdmin });

  const [createFeedbackQuestion, { isLoading: creatingQuestion }] = useCreateFeedbackQuestionMutation();
  const [updateFeedbackQuestion, { isLoading: updatingQuestion }] = useUpdateFeedbackQuestionMutation();
  const [deleteFeedbackQuestion, { isLoading: deletingQuestion }] = useDeleteFeedbackQuestionMutation();
  const [reorderFeedbackQuestions, { isLoading: reorderingQuestions }] = useReorderFeedbackQuestionsMutation();

  const [createFeedbackSlot, { isLoading: creatingSlot }] = useCreateFeedbackSlotMutation();
  const [updateFeedbackSlot, { isLoading: updatingSlot }] = useUpdateFeedbackSlotMutation();
  const [deleteFeedbackSlot, { isLoading: deletingSlot }] = useDeleteFeedbackSlotMutation();
  const [reorderFeedbackSlots, { isLoading: reorderingSlots }] = useReorderFeedbackSlotsMutation();

  const [selectedDeptId, setSelectedDeptId] = useState(null);
  const [selectedFaculty, setSelectedFaculty] = useState(null);
  const [isManagingQuestions, setIsManagingQuestions] = useState(false);
  const [isManagingSlots, setIsManagingSlots] = useState(false);
  const [studentAccessDrawerOpen, setStudentAccessDrawerOpen] = useState(false);
  const [facultySearch, setFacultySearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [manualRefreshing, setManualRefreshing] = useState(false);

  const {
    data: deptStudentsSummaryRes,
    refetch: refetchDeptStudents,
  } = useGetDepartmentStudentsForFeedbackQuery(selectedDeptId, {
    skip: !selectedDeptId,
  });
  const selectedStudentsCount = deptStudentsSummaryRes?.selectedCount ?? 0;

  const questions = useMemo(() => questionsRes?.data || [], [questionsRes?.data]);
  const slots = useMemo(() => slotsRes?.data || [], [slotsRes?.data]);
  const allFeedbacks = useMemo(() => feedbacksRes?.data || [], [feedbacksRes?.data]);

  const isMutatingQuestions =
    creatingQuestion || updatingQuestion || deletingQuestion || reorderingQuestions;
  const isMutatingSlots =
    creatingSlot || updatingSlot || deletingSlot || reorderingSlots;
  const isRefreshing =
    manualRefreshing ||
    deptsFetching ||
    usersFetching ||
    feedbacksFetching ||
    questionsFetching ||
    slotsFetching;

  const handleRefresh = async () => {
    setManualRefreshing(true);
    try {
      await Promise.all([
        refetchDepts(),
        refetchUsers(),
        refetchFeedbacks(),
        refetchQuestions(),
        refetchSlots(),
        selectedDeptId ? refetchDeptStudents() : Promise.resolve(),
      ]);
    } finally {
      setTimeout(() => setManualRefreshing(false), 300);
    }
  };

  const departments = useMemo(() => {
    const list = departmentsData?.data || [];
    return [...list].sort((a, b) => Number(b.isActive !== false) - Number(a.isActive !== false));
  }, [departmentsData]);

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

    // Include central/general staff (e.g. Leadership, SuperAdmin, General) so none are hidden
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

    return buckets;
  }, [departments, activeUsers, allFeedbacks]);

  const selectedDept = useMemo(
    () => departmentBuckets.find((d) => String(d._id) === String(selectedDeptId)) || null,
    [departmentBuckets, selectedDeptId]
  );

  // Role filter options for Level 2
  const roleFilterOptions = useMemo(() => {
    if (!selectedDept) return [{ value: "all", label: "All Roles" }];
    const counts = {};
    selectedDept.faculties.forEach((f) => {
      const cat = getFacultyCategory(f);
      counts[cat.key] = (counts[cat.key] || 0) + 1;
    });
    const labels = {
      leadership: "Leadership (CEO / Chairman)",
      superadmin: "Super Admin",
      hod: "HOD",
      faculty: "Faculty",
      coordinator: "Coordinator",
      placement: "Placement Officer",
    };
    return [
      { value: "all", label: `All Roles (${selectedDept.faculties.length})` },
      ...Object.entries(counts).map(([key, count]) => ({
        value: key,
        label: `${labels[key] || key} (${count})`,
      })),
    ];
  }, [selectedDept]);

  // Filtered Faculties for Level 2 with attached feedback counts & avg rating
  const filteredFaculties = useMemo(() => {
    if (!selectedDept) return [];
    const q = facultySearch.trim().toLowerCase();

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
      .filter((fac) => {
        if (roleFilter !== "all" && getFacultyCategory(fac).key !== roleFilter) {
          return false;
        }
        if (q) {
          const match =
            fac.name?.toLowerCase().includes(q) ||
            fac.position?.toLowerCase().includes(q) ||
            fac.role?.toLowerCase().includes(q) ||
            fac.email?.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.avgNum !== a.avgNum) return b.avgNum - a.avgNum;
        if (b.feedbackCount !== a.feedbackCount) return b.feedbackCount - a.feedbackCount;
        return (a.name || "").localeCompare(b.name || "");
      });
  }, [selectedDept, allFeedbacks, roleFilter, facultySearch]);

  const selectedFacultyFeedbacks = useMemo(() => {
    if (!selectedFaculty) return [];
    return allFeedbacks.filter((fb) => doesFeedbackMatchFaculty(fb, selectedFaculty));
  }, [selectedFaculty, allFeedbacks]);

  if (!isSuperAdmin || feedbacksError?.status === 403) {
    return <Navigate to="/unauthorized" replace />;
  }

  if (
    currentUserLoading ||
    deptsLoading ||
    usersLoading ||
    questionsLoading ||
    slotsLoading ||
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
            ? `${selectedDept?.name || "Department"} · ${selectedFacultyFeedbacks.length} ${
                selectedFacultyFeedbacks.length === 1 ? "Feedback" : "Feedbacks"
              }`
            : selectedDept
            ? `${selectedDept.faculties.length} Faculties · ${selectedDept.feedbacks.length} Student Feedbacks`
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
            setFacultySearch("");
            setRoleFilter("all");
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
            {selectedDept && !selectedFaculty && !isManagingQuestions && !isManagingSlots && (
              <button
                type="button"
                onClick={() => setStudentAccessDrawerOpen(true)}
                className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
              >
                <UserCheck size={15} className="text-orange-600" />
                <span>Select Students</span>
                <span className="px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-800 text-[10px]">
                  {selectedStudentsCount}
                </span>
              </button>
            )}
            {!isManagingQuestions && !isManagingSlots && (
              <>
                <button
                  type="button"
                  onClick={() => setIsManagingSlots(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 bg-white hover:bg-orange-50 text-gray-700 hover:text-orange-700 border border-gray-200 hover:border-orange-300 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
                >
                  <Clock size={15} className="text-orange-500" />
                  <span>Feedback Slots</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-gray-100 text-gray-700 text-[10px]">
                    {slots.filter((s) => s.isActive !== false).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsManagingQuestions(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 h-9 px-3.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <ListChecks size={15} />
                  <span>Feedback Questions</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px]">
                    {questions.filter((q) => q.isActive !== false).length}
                  </span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 text-gray-600 hover:text-orange-500 hover:border-orange-300 transition bg-white cursor-pointer shadow-2xs disabled:opacity-60"
              title="Refresh Feedbacks"
              aria-label="Refresh Feedbacks"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-orange-500" : ""}`} />
            </button>
          </div>
        }
      />

      <div className="px-3 sm:px-6 mt-3.5 sm:mt-6 pb-8 space-y-4 sm:space-y-5">
        {/* Mobile Quick Actions Bar (keeps top Header clean on <1024px) */}
        {!isManagingQuestions && !isManagingSlots && (
          <div className="flex flex-wrap items-center gap-2 lg:hidden">
            {selectedDept && !selectedFaculty && (
              <button
                type="button"
                onClick={() => setStudentAccessDrawerOpen(true)}
                className="flex-1 min-w-[calc(50%-0.25rem)] sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-white hover:bg-orange-50 text-orange-700 border border-orange-300 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
              >
                <UserCheck size={14} className="text-orange-600 shrink-0" />
                <span className="truncate">Select Students</span>
                <span className="px-1.5 py-0.2 rounded-full bg-orange-100 text-orange-800 text-[10px] shrink-0">
                  {selectedStudentsCount}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsManagingSlots(true)}
              className="flex-1 min-w-[calc(50%-0.25rem)] sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-white hover:bg-orange-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold transition shadow-2xs cursor-pointer"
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
              className="flex-1 min-w-full sm:min-w-0 sm:flex-initial inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <ListChecks size={14} className="shrink-0" />
              <span className="truncate">Feedback Questions</span>
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-white text-[10px] shrink-0">
                {questions.filter((q) => q.isActive !== false).length}
              </span>
            </button>
          </div>
        )}
        {isManagingQuestions ? (
          <ManageFeedbackQuestionsView
            questions={questions}
            isMutating={isMutatingQuestions}
            onCreateQuestion={(payload) => createFeedbackQuestion(payload).unwrap()}
            onUpdateQuestion={(payload) => updateFeedbackQuestion(payload).unwrap()}
            onDeleteQuestion={(id) => deleteFeedbackQuestion(id).unwrap()}
            onReorderQuestions={(orderedIds) => reorderFeedbackQuestions(orderedIds).unwrap()}
          />
        ) : isManagingSlots ? (
          <ManageFeedbackSlotsView
            slots={slots}
            isMutating={isMutatingSlots}
            onCreateSlot={(payload) => createFeedbackSlot(payload).unwrap()}
            onUpdateSlot={(payload) => updateFeedbackSlot(payload).unwrap()}
            onDeleteSlot={(id) => deleteFeedbackSlot(id).unwrap()}
            onReorderSlots={(orderedIds) => reorderFeedbackSlots(orderedIds).unwrap()}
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
            departmentName={selectedDept?.name || ""}
            feedbacks={selectedFacultyFeedbacks}
            slots={slots}
          />
        ) : (
          /* ══════════════════════════════════════════════════════════════════
             LEVEL 2: SELECTED DEPARTMENT FACULTIES GRID
             ══════════════════════════════════════════════════════════════════ */
          <>
            {/* Search & Role Filter Toolbar */}
            <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <search className="relative flex-1 max-w-full md:max-w-md">
                  <Search
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={facultySearch}
                    onChange={(e) => setFacultySearch(e.target.value)}
                    placeholder="Search faculty by name, role, position, or email..."
                    className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/10 transition placeholder:text-gray-400 font-medium text-gray-800"
                  />
                  {facultySearch && (
                    <button
                      type="button"
                      onClick={() => setFacultySearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-100 cursor-pointer"
                      aria-label="Clear faculty search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </search>

                <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap sm:flex-nowrap">
                  <SelectDropdown
                    value={roleFilter}
                    onChange={(val) => setRoleFilter(val || "all")}
                    options={roleFilterOptions}
                    placeholder="All Roles"
                    align="right"
                    className="w-full sm:w-52"
                    buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                  />

                  {(roleFilter !== "all" || facultySearch.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRoleFilter("all");
                        setFacultySearch("");
                      }}
                      className="inline-flex h-10 w-full sm:w-auto px-3 items-center justify-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-xl border border-orange-200/80 transition cursor-pointer shrink-0"
                    >
                      <RotateCcw size={13} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Faculty Profile Cards Grid */}
            {filteredFaculties.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No Faculty Members Found"
                subtitle={
                  selectedDept.faculties.length === 0
                    ? `No active faculty members are currently assigned to ${selectedDept.name}.`
                    : "No faculty members matched your search or role filter."
                }
                actionText={
                  roleFilter !== "all" || facultySearch
                    ? "Reset Filters"
                    : "Back to Departments"
                }
                onAction={() => {
                  if (roleFilter !== "all" || facultySearch) {
                    setRoleFilter("all");
                    setFacultySearch("");
                  } else {
                    setSelectedDeptId(null);
                  }
                }}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
                {filteredFaculties.map((fac) => {
                  const cat = getFacultyCategory(fac);

                  return (
                    <div
                      key={fac._id}
                      onClick={() => setSelectedFaculty(fac)}
                      className="bg-gradient-to-b from-white to-slate-50/20 border border-gray-200 rounded-2xl shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-md hover:border-orange-300 overflow-hidden flex flex-col h-full group cursor-pointer"
                    >
                      {/* Top Accent Gradient Line (Matches CommonCard) */}
                      <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 to-amber-500 flex-shrink-0" />

                      <div className="p-4 sm:p-5 flex-1 flex flex-col">
                        {/* Top row: Avatar + Role Badge */}
                        <div className="flex items-start justify-between gap-3 mb-3.5">
                          {fac.profileImage ? (
                            <img
                              src={fac.profileImage}
                              alt={fac.name}
                              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border border-slate-200/80 shrink-0 shadow-2xs"
                            />
                          ) : (
                            <div
                              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br ${getAvatarGradient(
                                fac.name
                              )} text-white flex items-center justify-center text-base sm:text-lg font-black shrink-0 shadow-2xs`}
                            >
                              {getInitials(fac.name)}
                            </div>
                          )}

                          <span
                            className={`inline-flex items-center text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${cat.color}`}
                          >
                            {cat.badgeLabel}
                          </span>
                        </div>

                        {/* Faculty Name & Position Subtitle */}
                        <h3 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight leading-snug truncate group-hover:text-orange-600 transition-colors">
                          {fac.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 tracking-wide mt-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" />
                          <span className="truncate">{fac.position || cat.label || "Faculty Member"}</span>
                        </div>

                        {/* Divider */}
                        <div className="border-t border-slate-100/70 my-3.5" />

                        {/* 2-Column Software Metric Tiles */}
                        <div className="grid grid-cols-2 gap-2 sm:gap-3 mt-auto">
                          <div className="border rounded-xl p-2 sm:p-2.5 flex items-center gap-2 sm:gap-2.5 bg-slate-50/50 border-slate-100/75 group-hover:bg-white transition-all duration-200">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 border bg-gradient-to-tr from-orange-50 to-amber-50 border-orange-100/40 text-orange-500">
                              <Star size={15} className={fac.avgRating ? "fill-amber-400 text-amber-500" : ""} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider block">
                                Overall Rating
                              </span>
                              <span className="text-xs font-black text-gray-800 truncate block">
                                {fac.avgRating ? `${fac.avgRating} / 5` : "0.0 / 5"}
                              </span>
                            </div>
                          </div>

                          <div className="border rounded-xl p-2 sm:p-2.5 flex items-center gap-2 sm:gap-2.5 bg-slate-50/50 border-slate-100/75 group-hover:bg-white transition-all duration-200">
                            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 border bg-gradient-to-tr from-orange-50 to-amber-50 border-orange-100/40 text-orange-500">
                              <MessageSquare size={15} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider block">
                                Feedbacks
                              </span>
                              <span className="text-xs font-black text-gray-800 truncate block">
                                {fac.feedbackCount} {fac.feedbackCount === 1 ? "Review" : "Reviews"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* CommonCard-Style Action Footer */}
                      <div className="flex gap-2.5 sm:gap-3 px-4 sm:px-5 pb-4 sm:pb-5 mt-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFaculty(fac);
                          }}
                          className="flex-1 border border-gray-200 rounded-xl py-2.5 text-xs font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] flex items-center justify-center gap-1.5 text-gray-700 hover:bg-slate-50 hover:border-gray-400 cursor-pointer shadow-2xs hover:shadow-xs"
                        >
                          <MdVisibility size={14} />
                          <span>VIEW FEEDBACK</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Department Student Feedback Access Drawer */}
      <ManageDepartmentStudentsDrawer
        isOpen={studentAccessDrawerOpen}
        onClose={() => setStudentAccessDrawerOpen(false)}
        department={selectedDept}
      />
    </>
  );
}
