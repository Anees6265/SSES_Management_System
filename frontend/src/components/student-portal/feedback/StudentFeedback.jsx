/* eslint-disable react/prop-types */
import { useState, useMemo, useEffect, useRef, useId } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MessageSquare,
  Plus,
  Clock,
  CheckCircle2,
  Star,
  Calendar,
  Search,
  X,
  AlertCircle,
  Users,
  ChevronDown,
} from "lucide-react";
import { MdCheck } from "react-icons/md";
import {
  useGetMyStudentProfileQuery,
  useGetFacultiesQuery,
  useGetStudentFeedbackQuestionsQuery,
  useGetStudentFeedbackSlotsQuery,
  useGetMyFeedbacksQuery,
  useSubmitMyFeedbackMutation,
} from "../../../redux/api/studentApi";
import { getFacultyCategory } from "../../../utils/facultyHelpers";
import SecurityHelmet from "../../shared/SecurityHelmet";
import { buttonStyles } from "../../../styles/buttonStyles";

const RATING_LABELS = {
  1: "Needs Improvement",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

const getTodayKey = (now = new Date()) => {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

const getInitials = (name = "") =>
  name
    .split(" ")
    .map((n) => n[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase() || "T";

// ── Software-style Searchable Teacher Select Dropdown ────────────────────────
const TeacherSelectDropdown = ({
  faculties = [],
  value = "",
  onChange,
  isLoading = false,
  hasError = false,
  errorId,
  buttonRef,
  labelId,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    } else {
      setSearchQuery("");
    }
  }, [isOpen]);

  const filteredFaculties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return faculties;
    return faculties.filter(
      (fac) =>
        fac.name?.toLowerCase().includes(q) ||
        fac.position?.toLowerCase().includes(q) ||
        fac.role?.toLowerCase().includes(q) ||
        fac.departmentId?.name?.toLowerCase().includes(q)
    );
  }, [faculties, searchQuery]);

  const selectedTeacher = useMemo(
    () => faculties.find((f) => String(f._id) === String(value)) || null,
    [faculties, value]
  );

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={buttonRef}
        type="button"
        aria-labelledby={labelId}
        aria-expanded={isOpen}
        aria-invalid={hasError ? "true" : "false"}
        aria-describedby={hasError ? errorId : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-11 flex items-center justify-between gap-2 px-3.5 text-xs sm:text-sm border rounded-xl bg-white font-medium transition-all shadow-2xs focus:outline-none cursor-pointer ${
          isOpen
            ? "border-orange-500 ring-2 ring-orange-500/20"
            : hasError
            ? "border-rose-400"
            : "border-gray-200 hover:border-orange-400"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-left">
          <Users size={16} className={selectedTeacher ? "text-orange-500 shrink-0" : "text-gray-400 shrink-0"} />
          {selectedTeacher ? (
            <span className="text-gray-900 font-semibold truncate">
              {selectedTeacher.name}
              {selectedTeacher.position
                ? ` — ${selectedTeacher.position}`
                : selectedTeacher.role
                ? ` — ${selectedTeacher.role.toUpperCase()}`
                : ""}
            </span>
          ) : (
            <span className="text-gray-400 truncate">
              {isLoading ? "Loading teachers..." : "Select a teacher..."}
            </span>
          )}
        </div>
        <ChevronDown
          size={16}
          className={`text-gray-400 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-orange-500" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
          {/* Search inside dropdown */}
          <div className="p-2.5 border-b border-gray-100 bg-gray-50/70">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, role, department..."
                className="w-full pl-8 pr-8 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-orange-400 bg-white text-gray-800 transition-all placeholder:text-gray-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  aria-label="Clear teacher filter"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Scrollable teacher options */}
          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5 custom-scrollbar">
            {isLoading ? (
              <div className="p-4 text-center text-xs text-gray-400">Loading teachers...</div>
            ) : filteredFaculties.length === 0 ? (
              <div className="p-4 text-center text-xs text-gray-400">No teachers found.</div>
            ) : (
              filteredFaculties.map((fac) => {
                const isSelected = String(value) === String(fac._id);
                return (
                  <button
                    key={fac._id}
                    type="button"
                    onClick={() => {
                      onChange(String(fac._id));
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-xl text-left cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[var(--primary,#F97316)] text-white"
                        : "hover:bg-orange-50 text-gray-800"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      {fac.profileImage ? (
                        <img
                          src={fac.profileImage}
                          alt={fac.name}
                          className="w-7 h-7 rounded-lg object-cover shrink-0 border border-black/10"
                        />
                      ) : (
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                            isSelected ? "bg-white/20 text-white" : "bg-orange-100 text-orange-600"
                          }`}
                        >
                          {getInitials(fac.name)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className={`text-xs font-bold truncate ${isSelected ? "text-white" : "text-gray-900"}`}>
                          {fac.name}
                        </p>
                        <p className={`text-[10px] truncate ${isSelected ? "text-orange-100" : "text-gray-400"}`}>
                          {fac.position || fac.role?.toUpperCase() || "Faculty"}
                          {fac.departmentId?.name ? ` · ${fac.departmentId.name}` : ""}
                        </p>
                      </div>
                    </div>
                    {isSelected && <MdCheck size={16} className="shrink-0 text-white" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Native <dialog> Feedback Modal ───────────────────────────────────────────
const FeedbackModal = ({
  isOpen,
  initialSlotId = "",
  slots = [],
  faculties = [],
  facultiesLoading = false,
  todayDate = "",
  existingFeedbacks = [],
  onSubmitFeedback,
  onClose,
}) => {
  const dialogRef = useRef(null);
  const teacherBtnRef = useRef(null);
  const feedbackTextareaRef = useRef(null);

  const titleId = useId();
  const teacherLabelId = useId();
  const teacherErrorId = useId();
  const subjectInputId = useId();
  const feedbackInputId = useId();
  const feedbackErrorId = useId();

  const defaultSlotId = useMemo(() => {
    if (initialSlotId) return initialSlotId;
    const openUnsubmitted = [...slots].reverse().find(
      (s) => s.isFeedbackWindowOpen && s.submittedCount === 0
    );
    if (openUnsubmitted) return openUnsubmitted.id;
    const anyUnsubmitted = slots.find((s) => s.submittedCount === 0);
    return anyUnsubmitted?.id || slots[0]?.id || "slot_1";
  }, [initialSlotId, slots]);

  const [slotId, setSlotId] = useState(defaultSlotId);
  const [teacherId, setTeacherId] = useState("");
  const [subject, setSubject] = useState("");
  const [rating, setRating] = useState(5);
  const [questionRatings, setQuestionRatings] = useState({});
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState({ slotId: false, teacherId: false, feedback: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const {
    data: teacherQuestionsRes,
    isFetching: teacherQuestionsFetching,
    refetch: refetchTeacherQuestions,
  } = useGetStudentFeedbackQuestionsQuery(teacherId, {
    skip: !isOpen || !teacherId,
  });

  useEffect(() => {
    if (isOpen && teacherId) {
      refetchTeacherQuestions();
    }
  }, [isOpen, teacherId, refetchTeacherQuestions]);

  const questions = useMemo(() => {
    if (!teacherId) return [];
    return (teacherQuestionsRes?.data || []).filter((q) => q.isActive !== false);
  }, [teacherId, teacherQuestionsRes?.data]);

  // Reset form state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSlotId(defaultSlotId);
    setTeacherId("");
    setSubject("");
    setRating(5);
    setQuestionRatings({});
    setFeedbackText("");
    setIsSubmitting(false);
    setTouched({ slotId: false, teacherId: false, feedback: false });
    setSubmitAttempted(false);
  }, [isOpen, defaultSlotId]);

  // Ensure every question for the selected faculty defaults to 5 stars
  useEffect(() => {
    if (!isOpen || questions.length === 0) return;
    setQuestionRatings((prev) => {
      const next = { ...prev };
      let changed = false;
      questions.forEach((q) => {
        const qKey = String(q._id || q.id);
        if (next[qKey] === undefined) {
          next[qKey] = 5;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [isOpen, questions]);

  // Open / close native <dialog> via showModal()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = dialog.open && isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && dialog.open && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === slotId) || slots[0] || null,
    [slots, slotId]
  );

  const isSelectedSlotSubmitted = useMemo(() => {
    const effectiveSlotId = selectedSlot?.id || slotId;
    return existingFeedbacks.some(
      (item) => item.feedbackDate === todayDate && item.slotId === effectiveSlotId
    );
  }, [existingFeedbacks, todayDate, selectedSlot?.id, slotId]);

  const isSelectedSlotWindowOpen = Boolean(selectedSlot?.isFeedbackWindowOpen);

  const selectedTeacher = useMemo(
    () => faculties.find((f) => String(f._id) === String(teacherId)) || null,
    [faculties, teacherId]
  );

  const teacherError = !teacherId ? "Please select a teacher for your feedback." : "";
  const trimmedFeedback = feedbackText.trim();
  const feedbackError = !trimmedFeedback
    ? "Please enter your feedback message."
    : trimmedFeedback.length < 3
    ? "Feedback must be at least 3 characters."
    : "";

  const showTeacherError = (touched.teacherId || submitAttempted) && Boolean(teacherError);
  const showFeedbackError = (touched.feedback || submitAttempted) && Boolean(feedbackError);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) {
      dialog.returnValue = "";
      if (dialog.open) dialog.close();
    }
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitAttempted(true);

    if (!selectedSlot && !slotId) return;
    if (teacherError) {
      teacherBtnRef.current?.focus();
      return;
    }
    if (feedbackError) {
      feedbackTextareaRef.current?.focus();
      return;
    }

    const effectiveSlotId = selectedSlot?.id || slotId;
    const duplicate = existingFeedbacks.some(
      (item) => item.feedbackDate === todayDate && item.slotId === effectiveSlotId
    );

    if (duplicate) {
      toast.error(
        `You have already submitted feedback for ${
          selectedSlot?.title || effectiveSlotId
        } today. Only 1 feedback per slot is allowed.`
      );
      return;
    }

    if (!isSelectedSlotWindowOpen) {
      toast.error(
        `Feedback for ${selectedSlot?.title || effectiveSlotId} can only be submitted between ${
          selectedSlot?.feedbackStartLabel || "slot end"
        } and ${selectedSlot?.feedbackEndLabel || "next slot start"}.`
      );
      return;
    }

    const computedQuestionRatings = questions.map((q) => {
      const qKey = String(q._id || q.id);
      return {
        questionId: qKey,
        questionText: q.text,
        rating: Number(questionRatings[qKey]) || 5,
      };
    });

    const effectiveOverallRating =
      computedQuestionRatings.length > 0
        ? Number(
            (
              computedQuestionRatings.reduce((sum, qr) => sum + qr.rating, 0) /
              computedQuestionRatings.length
            ).toFixed(1)
          )
        : rating;

    setIsSubmitting(true);
    try {
      await onSubmitFeedback({
        teacherId: String(teacherId),
        slotId: effectiveSlotId,
        feedbackDate: todayDate,
        subject: subject.trim(),
        rating: effectiveOverallRating,
        questionRatings: computedQuestionRatings,
        feedback: trimmedFeedback,
      });

      toast.success("Feedback submitted successfully!");
      handleClose();
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Failed to submit feedback. Please try again.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedTeacherCat = selectedTeacher ? getFacultyCategory(selectedTeacher) : null;

  return (
    <dialog
      ref={dialogRef}
      {...{ closedby: "any" }}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className="m-auto w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] max-w-lg rounded-2xl sm:rounded-3xl border border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col max-h-[92dvh] sm:max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-3.5 sm:px-6 py-3 sm:py-4 border-b border-gray-100 bg-gray-50/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <MessageSquare size={18} />
            </div>
            <div className="min-w-0">
              <h1 id={titleId} className="text-sm sm:text-base font-bold text-gray-900 truncate">
                Give Teacher Feedback
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-500 truncate">
                Submit feedback during the slot&apos;s fixed window
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close feedback modal"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto flex-1 px-3.5 sm:px-6 py-3.5 sm:py-4 space-y-4">
          {/* 1. Fixed Lecture Slot (Read-Only) */}
          <div>
            <span className="block text-xs font-bold text-gray-700 mb-1.5">
              Lecture Slot
            </span>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-orange-200/80 bg-orange-50/50">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                  <Clock size={15} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                    {selectedSlot?.title || slotId}
                  </p>
                  {selectedSlot?.time && (
                    <p className="text-[11px] font-medium text-gray-500 truncate">
                      Lecture: {selectedSlot.time}
                    </p>
                  )}
                </div>
              </div>

              {selectedSlot && (
                isSelectedSlotSubmitted ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                    <CheckCircle2 size={11} />
                    <span>Submitted Today</span>
                  </span>
                ) : isSelectedSlotWindowOpen ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Open ({selectedSlot.feedbackStartLabel} – {selectedSlot.feedbackEndLabel})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                    <Clock size={11} />
                    <span>Window Closed ({selectedSlot.feedbackStartLabel} – {selectedSlot.feedbackEndLabel})</span>
                  </span>
                )
              )}
            </div>
          </div>

          {/* 2. Teacher Selection (Software Searchable Dropdown) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                id={teacherLabelId}
                className="block text-xs font-bold text-gray-700"
              >
                Select Teacher <span className="text-rose-500" aria-hidden="true">*</span>
              </span>
              <span className="text-[10px] font-semibold text-gray-400">
                {faculties.length} available
              </span>
            </div>

            <TeacherSelectDropdown
              buttonRef={teacherBtnRef}
              labelId={teacherLabelId}
              faculties={faculties}
              value={teacherId}
              onChange={(val) => {
                setTeacherId(val);
                setTouched((prev) => ({ ...prev, teacherId: true }));
              }}
              isLoading={facultiesLoading}
              hasError={showTeacherError}
              errorId={teacherErrorId}
            />

            {showTeacherError && (
              <p id={teacherErrorId} className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {teacherError}
              </p>
            )}

            {/* Selected Teacher Preview Card */}
            {selectedTeacher && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-orange-50/70 border border-orange-200/80">
                {selectedTeacher.profileImage ? (
                  <img
                    src={selectedTeacher.profileImage}
                    alt={selectedTeacher.name}
                    className="w-9 h-9 rounded-xl object-cover border border-orange-200 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                    {getInitials(selectedTeacher.name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-gray-900 truncate">{selectedTeacher.name}</p>
                  <p className="text-[10px] font-semibold text-gray-500 truncate">
                    {selectedTeacherCat?.badgeLabel || "FACULTY"}
                    {selectedTeacher.position ? ` · ${selectedTeacher.position}` : ""}
                    {selectedTeacher.departmentId?.name ? ` · ${selectedTeacher.departmentId.name}` : ""}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 3. Subject (Optional) */}
          <div>
            <label
              htmlFor={subjectInputId}
              className="block text-xs font-bold text-gray-700 mb-1.5"
            >
              Subject / Topic <span className="text-gray-400 font-normal">(Optional)</span>
            </label>
            <input
              id={subjectInputId}
              name="subject"
              type="text"
              maxLength={150}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., DSA, Python Tuple, Aptitude..."
              className="w-full h-11 border border-gray-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-gray-800 bg-white focus:border-orange-400 transition-all"
            />
          </div>

          {/* 4. Question-wise Star Marking (Configured by SuperAdmin) */}
          {!teacherId ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-gray-500 font-medium text-center">
              Select a teacher above to load evaluation questions for their department.
            </div>
          ) : teacherQuestionsFetching && questions.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-gray-500 font-medium text-center">
              Loading evaluation questions...
            </div>
          ) : questions.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-gray-700">
                  Evaluation Questions <span className="text-rose-500" aria-hidden="true">*</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/80">
                  <Star size={11} className="fill-amber-400 text-amber-500" />
                  <span>
                    Overall:{" "}
                    {(
                      questions.reduce((sum, q) => {
                        const qKey = String(q._id || q.id);
                        return sum + (Number(questionRatings[qKey]) || 5);
                      }, 0) / questions.length
                    ).toFixed(1)}
                    /5
                  </span>
                </span>
              </div>

              <div className="space-y-2.5">
                {questions.map((q, idx) => {
                  const qKey = String(q._id || q.id);
                  const currentVal = Number(questionRatings[qKey]) || 5;
                  return (
                    <fieldset
                      key={qKey}
                      className="p-3 rounded-xl bg-gray-50/80 border border-gray-200/80 space-y-2"
                    >
                      <legend className="text-xs font-semibold text-gray-800 leading-snug float-left w-full mb-1.5">
                        <span className="text-orange-600 font-black mr-1.5">Q{idx + 1}.</span>
                        <span>{q.text}</span>
                        <span className="text-[10px] font-bold text-orange-600 ml-1.5">
                          ({RATING_LABELS[currentVal]})
                        </span>
                      </legend>
                      <div className="clear-both grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5].map((starVal) => {
                          const isSelected = currentVal === starVal;
                          const isFilled = starVal <= currentVal;
                          return (
                            <label
                              key={starVal}
                              className={`flex items-center justify-center gap-1 min-h-[36px] rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                                isSelected
                                  ? "bg-orange-500 text-white border-orange-500 shadow-2xs"
                                  : isFilled
                                  ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                                  : "bg-white text-gray-500 border-gray-200 hover:bg-gray-100"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`question_${qKey}`}
                                value={starVal}
                                checked={isSelected}
                                onChange={() =>
                                  setQuestionRatings((prev) => ({
                                    ...prev,
                                    [qKey]: starVal,
                                  }))
                                }
                                className="sr-only"
                              />
                              <Star
                                size={13}
                                className={isFilled ? "fill-current" : ""}
                                aria-hidden="true"
                              />
                              <span>{starVal}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>
          ) : (
            <fieldset>
              <legend className="text-xs font-bold text-gray-700 mb-1.5">
                Session Rating <span className="text-orange-600 font-semibold ml-1">({RATING_LABELS[rating]})</span>
              </legend>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const isSelected = rating === starVal;
                  const isFilled = starVal <= rating;
                  return (
                    <label
                      key={starVal}
                      className={`flex items-center justify-center gap-1 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        isSelected
                          ? "bg-orange-500 text-white border-orange-500 shadow-xs"
                          : isFilled
                          ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                          : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      <input
                        type="radio"
                        name="rating"
                        value={starVal}
                        checked={isSelected}
                        onChange={() => setRating(starVal)}
                        className="sr-only"
                      />
                      <Star
                        size={14}
                        className={isFilled ? "fill-current" : ""}
                        aria-hidden="true"
                      />
                      <span>{starVal}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {/* 5. Feedback Message */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor={feedbackInputId}
                className="block text-xs font-bold text-gray-700"
              >
                Your Feedback <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <span className="text-[10px] font-semibold text-gray-400">
                {feedbackText.length}/2000
              </span>
            </div>
            <textarea
              ref={feedbackTextareaRef}
              id={feedbackInputId}
              name="feedback"
              rows={4}
              required
              minLength={3}
              maxLength={2000}
              value={feedbackText}
              aria-invalid={showFeedbackError ? "true" : "false"}
              aria-describedby={showFeedbackError ? feedbackErrorId : undefined}
              onChange={(e) => setFeedbackText(e.target.value)}
              onBlur={() => setTouched((prev) => ({ ...prev, feedback: true }))}
              placeholder="Write your feedback about today's slot lecture, teaching clarity, doubts solved, etc..."
              className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-gray-800 bg-white focus:border-orange-400 transition-all resize-y"
            />
            {showFeedbackError && (
              <p id={feedbackErrorId} className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {feedbackError}
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="pt-2.5 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-2.5 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className={`${buttonStyles.cancel} w-full sm:w-auto px-4 py-2.5 min-h-[42px] text-xs flex items-center justify-center`}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isSelectedSlotSubmitted || !isSelectedSlotWindowOpen}
              className={`${buttonStyles.primary} w-full sm:w-auto px-5 py-2.5 min-h-[42px] text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5`}
            >
              {isSubmitting
                ? "Submitting..."
                : isSelectedSlotSubmitted
                ? "Already Submitted"
                : !isSelectedSlotWindowOpen
                ? "Window Closed"
                : "Submit Feedback"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

// ── Main Page Component ──────────────────────────────────────────────────────
export default function StudentFeedback() {
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedSlotForModal, setSelectedSlotForModal] = useState("");
  const [now, setNow] = useState(() => new Date());

  const { data: profileRes, isLoading: profileLoading } = useGetMyStudentProfileQuery();
  const canGiveFeedback = Boolean(profileRes?.data?.canGiveFeedback);
  const skipFeedbackQueries = profileLoading || !canGiveFeedback;

  const { data: facultiesRes, isLoading: facultiesLoading } = useGetFacultiesQuery(
    { excludeLeadership: true },
    { skip: skipFeedbackQueries }
  );
  const { data: feedbacksRes } = useGetMyFeedbacksQuery(undefined, {
    skip: skipFeedbackQueries,
  });
  const { data: slotsRes, refetch: refetchSlots } = useGetStudentFeedbackSlotsQuery(undefined, {
    skip: skipFeedbackQueries,
  });
  const [submitMyFeedback] = useSubmitMyFeedbackMutation();

  const feedbacks = useMemo(() => feedbacksRes?.data || [], [feedbacksRes?.data]);
  const rawSlots = useMemo(() => slotsRes?.data || [], [slotsRes?.data]);

  // Keep live clock updated every 15 seconds so slot windows unlock/lock promptly
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15 * 1000);
    return () => clearInterval(timer);
  }, []);

  const todayDate = useMemo(() => getTodayKey(now), [now]);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots = useMemo(() => {
    return rawSlots.map((slot) => {
      const slotKey = slot.id || slot.key;
      const slotFeedbacks = feedbacks.filter(
        (f) => f.feedbackDate === todayDate && f.slotId === slotKey
      );
      const isBeforeWindow = currentMinutes < slot.feedbackStartMinutes;
      const isWindowClosed = currentMinutes > slot.feedbackEndMinutes;
      const isFeedbackWindowOpen =
        currentMinutes >= slot.feedbackStartMinutes &&
        currentMinutes <= slot.feedbackEndMinutes;

      return {
        ...slot,
        id: slotKey,
        isBeforeWindow,
        isWindowClosed,
        isFeedbackWindowOpen,
        submittedCount: slotFeedbacks.length,
      };
    });
  }, [rawSlots, feedbacks, todayDate, currentMinutes]);

  const todaySubmittedSlotsCount = useMemo(
    () => slots.filter((s) => s.submittedCount > 0).length,
    [slots]
  );

  const faculties = useMemo(
    () =>
      (facultiesRes?.data || []).filter(
        (fac) => getFacultyCategory(fac).key !== "leadership"
      ),
    [facultiesRes?.data]
  );

  const handleAddFeedback = async (payload) => {
    await submitMyFeedback(payload).unwrap();
  };

  const allSlotsSubmittedToday = useMemo(
    () => slots.length > 0 && slots.every((s) => s.submittedCount > 0),
    [slots]
  );

  const openUnsubmittedSlot = useMemo(
    () => slots.find((s) => s.isFeedbackWindowOpen && s.submittedCount === 0) || null,
    [slots]
  );

  const openModalForSlot = (slotId = "") => {
    if (slotId) {
      const targetSlot = slots.find((s) => s.id === slotId);
      if (targetSlot && targetSlot.submittedCount > 0) {
        toast.info(`You have already submitted feedback for ${targetSlot.title} today.`);
        return;
      }
      if (targetSlot && !targetSlot.isFeedbackWindowOpen) {
        toast.info(
          `Feedback for ${targetSlot.title} is only open between ${targetSlot.feedbackStartLabel} and ${targetSlot.feedbackEndLabel}.`
        );
        return;
      }
    } else if (allSlotsSubmittedToday) {
      toast.info("You have already submitted feedback for all slots today.");
      return;
    } else if (!openUnsubmittedSlot) {
      toast.info("No lecture slot feedback window is open right now.");
      return;
    }
    refetchSlots();
    setSelectedSlotForModal(slotId || openUnsubmittedSlot?.id || "");
    setModalOpen(true);
  };

  if (profileLoading) {
    return (
      <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xs animate-pulse space-y-4">
        <div className="h-5 w-48 bg-gray-200 rounded" />
        <div className="h-24 bg-gray-100 rounded-xl" />
      </div>
    );
  }

  if (!canGiveFeedback) {
    return <Navigate to="/student-portal/dashboard" replace />;
  }

  return (
    <>
      <SecurityHelmet
        title="Teacher Feedback - Student Portal"
        description="Submit slot-wise faculty feedback securely during scheduled feedback windows."
      />
      <div className="space-y-4 sm:space-y-5">
        {/* ── 1. Header Card ── */}
      <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-xs">
        <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
        <div className="p-3.5 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-gray-900">
                  Teacher Feedback
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-600 border border-orange-100">
                  {todaySubmittedSlotsCount} / {slots.length} Today
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Share confidential slot-wise feedback for your teachers at the end of every lecture slot
              </p>
            </div>

            <div className="flex items-center justify-end w-full sm:w-auto">
              <button
                type="button"
                disabled={allSlotsSubmittedToday || !openUnsubmittedSlot}
                onClick={() => openModalForSlot("")}
                className={`w-full sm:w-auto flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2.5 sm:py-2 text-xs whitespace-nowrap ${
                  allSlotsSubmittedToday
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl font-bold tracking-wider uppercase cursor-not-allowed"
                    : !openUnsubmittedSlot
                    ? "bg-gray-100 text-gray-500 border border-gray-200 rounded-xl font-bold tracking-wider uppercase cursor-not-allowed"
                    : buttonStyles.primary
                }`}
              >
                {allSlotsSubmittedToday ? (
                  <CheckCircle2 size={16} />
                ) : !openUnsubmittedSlot ? (
                  <Clock size={16} />
                ) : (
                  <Plus size={16} />
                )}
                <span>
                  {allSlotsSubmittedToday
                    ? "All Slots Submitted"
                    : !openUnsubmittedSlot
                    ? "Window Closed"
                    : `Give ${openUnsubmittedSlot.title} Feedback`}
                </span>
              </button>
            </div>
          </div>

          {/* Today Slot Status Pill */}
          <div className="mt-3.5 pt-3 border-t border-gray-100/80">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100">
                <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">
                  {todaySubmittedSlotsCount} of {slots.length} Slots Submitted Today
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 2. Today's Lecture Slots (Slot-End Feedback) ── */}
      <div className="bg-white border border-gray-100 rounded-2xl p-3.5 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Clock size={15} className="text-orange-500" />
              <span>Today&apos;s Lecture Slots</span>
            </h3>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Each slot opens strictly during its fixed feedback window (between slot end and next slot start)
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-bold">
            <Calendar size={12} className="text-orange-500" />
            <span>{formatDateLabel(todayDate)}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {slots.map((slot) => {
            const hasSubmitted = slot.submittedCount > 0;
            const isOpen = slot.isFeedbackWindowOpen;

            return (
              <div
                key={slot.id}
                className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-all ${
                  hasSubmitted
                    ? "border-emerald-200 bg-emerald-50/30"
                    : isOpen
                    ? "border-orange-200 bg-orange-50/30"
                    : "border-gray-200 bg-gray-50/40"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-xs sm:text-sm font-bold text-gray-900">
                        {slot.title}
                      </h4>
                      <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
                        Lecture: {slot.time}
                      </p>
                      <p className="text-[11px] font-bold text-orange-700 mt-0.5">
                        Feedback: {slot.feedbackStartLabel} – {slot.feedbackEndLabel}
                      </p>
                    </div>

                    {hasSubmitted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                        <CheckCircle2 size={11} />
                        <span>Submitted</span>
                      </span>
                    ) : isOpen ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                        <span>Open · Closes {slot.feedbackEndLabel}</span>
                      </span>
                    ) : slot.isBeforeWindow ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 shrink-0">
                        <Clock size={10} />
                        <span>Opens {slot.feedbackStartLabel}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200/80 shrink-0">
                        <Clock size={10} />
                        <span>Closed</span>
                      </span>
                    )}
                  </div>

                </div>

                <button
                  type="button"
                  disabled={hasSubmitted || !isOpen}
                  onClick={() => openModalForSlot(slot.id)}
                  className={`w-full py-2 px-3 text-xs flex items-center justify-center gap-1.5 ${
                    hasSubmitted
                      ? "bg-emerald-100/70 text-emerald-800 border border-emerald-200 rounded-xl font-bold tracking-wider uppercase cursor-not-allowed opacity-90"
                      : isOpen
                      ? buttonStyles.primary
                      : "bg-gray-100 text-gray-500 border border-gray-200 rounded-xl font-bold tracking-wider uppercase cursor-not-allowed"
                  }`}
                >
                  {hasSubmitted ? (
                    <CheckCircle2 size={14} />
                  ) : isOpen ? (
                    <Plus size={14} />
                  ) : (
                    <Clock size={14} />
                  )}
                  <span>
                    {hasSubmitted
                      ? "Feedback Submitted"
                      : isOpen
                      ? "Give Slot Feedback"
                      : slot.isBeforeWindow
                      ? `Opens at ${slot.feedbackStartLabel}`
                      : "Time Window Closed"}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
      </div>

      {/* Feedback Submission Modal */}
      <FeedbackModal
        isOpen={modalOpen}
        initialSlotId={selectedSlotForModal}
        slots={slots}
        faculties={faculties}
        facultiesLoading={facultiesLoading}
        todayDate={todayDate}
        existingFeedbacks={feedbacks}
        onSubmitFeedback={handleAddFeedback}
        onClose={() => {
          setModalOpen(false);
          setSelectedSlotForModal("");
        }}
      />
    </>
  );
}
