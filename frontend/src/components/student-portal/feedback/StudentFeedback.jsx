/* eslint-disable react/prop-types */
import { useState, useMemo, useEffect, useRef, useId } from "react";
import { Navigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MessageSquare,
  Clock,
  CheckCircle2,
  Star,
  Calendar,
  Search,
  X,
  AlertCircle,
  Users,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Send,
  RotateCcw,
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

const getRatingTheme = (val) => {
  const num = Number(val);
  if (!num || num < 1) {
    return {
      selected: "",
      filled: "",
      labelText: "text-gray-400",
      badge: "bg-gray-100 text-gray-600 border-gray-200",
      star: "text-gray-400",
    };
  }
  if (num <= 2) {
    return {
      selected: "bg-red-500 text-white border-red-500 shadow-2xs",
      filled: "bg-red-50 text-red-700 border-red-200 hover:bg-red-100",
      labelText: "text-red-600",
      badge: "bg-red-50 text-red-700 border-red-200/80",
      star: "fill-red-500 text-red-500",
    };
  }
  if (num === 3) {
    return {
      selected: "fb-rating-3-selected shadow-2xs",
      filled: "fb-rating-3-filled",
      labelText: "fb-rating-3-text",
      badge: "fb-rating-3-badge",
      star: "fb-rating-3-star",
    };
  }
  return {
    selected: "bg-emerald-500 text-white border-emerald-500 shadow-2xs",
    filled: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100",
    labelText: "text-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    star: "fill-emerald-500 text-emerald-500",
  };
};

const IST_OFFSET_MS = 330 * 60 * 1000;

const getIstParts = (utcMs = Date.now()) => {
  const istDate = new Date(utcMs + IST_OFFSET_MS);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(istDate.getUTCDate()).padStart(2, "0");
  return {
    dateKey: `${y}-${m}-${d}`,
    minutes: istDate.getUTCHours() * 60 + istDate.getUTCMinutes(),
  };
};

const getTodayKey = (now = new Date()) => getIstParts(now.getTime()).dateKey;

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

// ── Software-style Searchable Multi-Select Teacher Dropdown ──────────────────
const TeacherSelectDropdown = ({
  faculties = [],
  values = [],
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

  const selectedSet = useMemo(
    () => new Set((Array.isArray(values) ? values : []).map(String)),
    [values]
  );

  const filteredFaculties = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return faculties;
    return faculties.filter((fac) => fac.name?.toLowerCase().includes(q));
  }, [faculties, searchQuery]);

  const selectedTeachers = useMemo(
    () => faculties.filter((f) => selectedSet.has(String(f._id))),
    [faculties, selectedSet]
  );

  const toggleTeacher = (idStr) => {
    const next = selectedSet.has(idStr)
      ? values.filter((id) => String(id) !== idStr)
      : [...values, idStr];
    onChange(next);
  };

  const triggerLabel =
    selectedTeachers.length === 0
      ? null
      : selectedTeachers.length === 1
      ? selectedTeachers[0].name
      : `${selectedTeachers.length} teachers selected (${selectedTeachers
          .map((t) => t.name)
          .join(", ")})`;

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
        className={`fb-dropdown-trigger w-full h-11 flex items-center justify-between gap-2 px-3.5 text-xs sm:text-sm border rounded-xl bg-white font-medium transition-all shadow-2xs focus:outline-none cursor-pointer ${
          isOpen
            ? "border-orange-500 ring-2 ring-orange-500/20"
            : hasError
            ? "border-rose-400"
            : "border-gray-200 hover:border-orange-400"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 text-left">
          <Users
            size={16}
            className={selectedTeachers.length > 0 ? "text-orange-500 shrink-0" : "text-gray-400 shrink-0"}
          />
          {triggerLabel ? (
            <span className="text-gray-900 font-semibold truncate">{triggerLabel}</span>
          ) : (
            <span className="text-gray-400 truncate">
              {isLoading ? "Loading teachers..." : "Select teacher(s)..."}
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
        <div className="fb-dropdown-panel absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100">
          {/* Search inside dropdown */}
          <div className="p-2.5 border-b border-gray-100 bg-gray-50/70">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by teacher name..."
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
                const idStr = String(fac._id);
                const isSelected = selectedSet.has(idStr);
                return (
                  <button
                    key={fac._id}
                    type="button"
                    onClick={() => toggleTeacher(idStr)}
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
                      </div>
                    </div>
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? "bg-white/20 border-white/60 text-white"
                          : "border-gray-300 bg-white"
                      }`}
                    >
                      {isSelected && <MdCheck size={13} className="shrink-0 text-white" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <div className="px-2.5 py-2 border-t border-gray-100 bg-gray-50/70 flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-semibold text-gray-500">
              {selectedTeachers.length} selected
            </span>
            <div className="flex items-center gap-2">
              {selectedTeachers.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-[11px] font-semibold text-gray-500 hover:text-rose-600 px-1.5 py-0.5 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[11px] font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 px-2.5 py-1 rounded-lg cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MAX_FEEDBACK_WORDS = 100;

const countWords = (text = "") => {
  const trimmed = String(text).trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
};

// ── Inline Slot Feedback Form Panel ──────────────────────────────────────────
const FeedbackFormPanel = ({
  slotId = "",
  slots = [],
  faculties = [],
  facultiesLoading = false,
  todayDate = "",
  existingFeedbacks = [],
  onSubmitFeedback,
}) => {
  const teacherBtnRef = useRef(null);
  const subjectInputRef = useRef(null);
  const ratingsSectionRef = useRef(null);
  const feedbackTextareaRef = useRef(null);

  const teacherLabelId = useId();
  const teacherErrorId = useId();
  const subjectInputId = useId();
  const subjectErrorId = useId();
  const feedbackInputId = useId();
  const feedbackErrorId = useId();

  const [teacherIds, setTeacherIds] = useState([]);
  const [subject, setSubject] = useState("");
  const [rating, setRating] = useState(0);
  const [questionRatings, setQuestionRatings] = useState({});
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState({ slotId: false, teacherId: false, subject: false, rating: false, feedback: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const sortedTeacherIds = useMemo(() => [...teacherIds].sort(), [teacherIds]);

  const {
    data: teacherQuestionsRes,
    isFetching: teacherQuestionsFetching,
    refetch: refetchTeacherQuestions,
  } = useGetStudentFeedbackQuestionsQuery(sortedTeacherIds, {
    skip: sortedTeacherIds.length === 0,
  });

  useEffect(() => {
    if (sortedTeacherIds.length > 0) {
      refetchTeacherQuestions();
    }
  }, [sortedTeacherIds, refetchTeacherQuestions]);

  const questions = useMemo(() => {
    if (teacherIds.length === 0) return [];
    return (teacherQuestionsRes?.data || []).filter((q) => q.isActive !== false);
  }, [teacherIds.length, teacherQuestionsRes?.data]);

  const resetFormState = () => {
    setTeacherIds([]);
    setSubject("");
    setRating(0);
    setQuestionRatings({});
    setFeedbackText("");
    setIsSubmitting(false);
    setTouched({ slotId: false, teacherId: false, subject: false, rating: false, feedback: false });
    setSubmitAttempted(false);
  };

  // Reset validation state when user switches slots
  useEffect(() => {
    setTouched({ slotId: false, teacherId: false, subject: false, rating: false, feedback: false });
    setSubmitAttempted(false);
  }, [slotId]);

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
  const isFormLocked = !selectedSlot || isSelectedSlotSubmitted || !isSelectedSlotWindowOpen;

  const teacherError =
    teacherIds.length === 0 ? "Please select at least one teacher for your feedback." : "";
  const trimmedSubject = subject.trim();
  const subjectError = !trimmedSubject
    ? "Please enter the topic / subject."
    : trimmedSubject.length < 2
    ? "Topic / Subject must be at least 2 characters."
    : "";
  const unratedQuestions = useMemo(
    () =>
      questions.filter((q) => {
        const v = Number(questionRatings[String(q._id || q.id)]);
        return !(v >= 1 && v <= 5);
      }),
    [questions, questionRatings]
  );
  const ratingError =
    teacherIds.length === 0
      ? ""
      : teacherQuestionsFetching && questions.length === 0
      ? "Please wait for evaluation questions to load."
      : questions.length > 0
      ? unratedQuestions.length > 0
        ? "Please select a rating for all evaluation questions."
        : ""
      : !(rating >= 1 && rating <= 5)
      ? "Please select a session rating."
      : "";
  const trimmedFeedback = feedbackText.trim();
  const feedbackWordCount = countWords(feedbackText);
  const feedbackError =
    feedbackWordCount > MAX_FEEDBACK_WORDS
      ? `Feedback cannot exceed ${MAX_FEEDBACK_WORDS} words.`
      : "";

  const showTeacherError = (touched.teacherId || submitAttempted) && Boolean(teacherError);
  const showSubjectError = (touched.subject || submitAttempted) && Boolean(subjectError);
  const showRatingError = (touched.rating || submitAttempted) && Boolean(ratingError);
  const showFeedbackError = (touched.feedback || submitAttempted) && Boolean(feedbackError);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isFormLocked) return;
    setSubmitAttempted(true);

    if (!selectedSlot && !slotId) return;
    if (teacherError) {
      teacherBtnRef.current?.focus();
      return;
    }
    if (subjectError) {
      subjectInputRef.current?.focus();
      return;
    }
    if (ratingError) {
      const targetRadio =
        ratingsSectionRef.current?.querySelector('[data-unrated="true"] input[type="radio"]') ||
        ratingsSectionRef.current?.querySelector('input[type="radio"]');
      targetRadio?.focus();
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
        rating: Number(questionRatings[qKey]),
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
        teacherIds: teacherIds.map(String),
        slotId: effectiveSlotId,
        feedbackDate: todayDate,
        subject: subject.trim(),
        rating: effectiveOverallRating,
        questionRatings: computedQuestionRatings,
        feedback: trimmedFeedback,
      });

      toast.success(
        teacherIds.length > 1
          ? `Feedback submitted for ${teacherIds.length} teachers!`
          : "Feedback submitted successfully!"
      );
      resetFormState();
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Failed to submit feedback. Please try again.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/90 via-white to-orange-50/30">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
            <MessageSquare size={18} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight truncate">
              {selectedSlot ? `${selectedSlot.title} Feedback` : "Submit Feedback"}
            </h3>
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate mt-0.5">
              {selectedSlot?.time
                ? `Lecture: ${selectedSlot.time} · Feedback Window: ${selectedSlot.feedbackStartLabel} – ${selectedSlot.feedbackEndLabel}`
                : "Select a slot from the left to submit feedback"}
            </p>
          </div>
        </div>

        {selectedSlot && (
          isSelectedSlotSubmitted ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/90 shadow-2xs shrink-0">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>Submitted Today</span>
            </span>
          ) : isSelectedSlotWindowOpen ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/90 shadow-2xs shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Window Open · Closes {selectedSlot.feedbackEndLabel}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200/90 shadow-2xs shrink-0">
              <Clock size={12} />
              <span>Window Closed</span>
            </span>
          )
        )}
      </div>

      {/* Form Body */}
      <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-6 space-y-5">
        {selectedSlot && isSelectedSlotSubmitted && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
            <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 size={15} />
            </div>
            <span>
              You have already submitted feedback for {selectedSlot.title} today. Only 1 submission per slot is allowed.
            </span>
          </div>
        )}

        {selectedSlot && !isSelectedSlotSubmitted && !isSelectedSlotWindowOpen && (
          <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
            <div className="w-7 h-7 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Clock size={15} />
            </div>
            <span>
              {selectedSlot.isBeforeWindow ? (
                <>
                  {selectedSlot.title} feedback opens after the 1st slot ends — between{" "}
                  <strong className="font-black">{selectedSlot.feedbackStartLabel}</strong> and{" "}
                  <strong className="font-black">{selectedSlot.feedbackEndLabel}</strong> today.
                </>
              ) : (
                <>
                  {selectedSlot.title} feedback window is closed right now. It is available between{" "}
                  <strong className="font-black">{selectedSlot.feedbackStartLabel}</strong> and{" "}
                  <strong className="font-black">{selectedSlot.feedbackEndLabel}</strong>.
                </>
              )}
            </span>
          </div>
        )}

        <div className={isFormLocked ? "opacity-55 pointer-events-none select-none space-y-5" : "space-y-5"}>
          {/* Step 1: Faculty & Topic */}
          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/50 p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-orange-100 text-orange-700 text-[10px] font-black flex items-center justify-center">
                  01
                </span>
                <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                  Faculty &amp; Session Topic
                </span>
              </div>
              <span className="text-[10.5px] font-semibold text-slate-400">
                {faculties.length} faculties
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
              {/* Teacher Selection */}
              <div className="space-y-1.5">
                <span
                  id={teacherLabelId}
                  className="block text-xs font-bold text-slate-700"
                >
                  Select Teacher(s) <span className="text-rose-500" aria-hidden="true">*</span>{" "}
                  <span className="text-[10.5px] font-normal text-slate-400">
                    (Multiple allowed)
                  </span>
                </span>

                <TeacherSelectDropdown
                  buttonRef={teacherBtnRef}
                  labelId={teacherLabelId}
                  faculties={faculties}
                  values={teacherIds}
                  onChange={(nextIds) => {
                    setTeacherIds(nextIds);
                    if (nextIds.length === 0) {
                      setQuestionRatings({});
                      setRating(0);
                    }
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
              </div>

              {/* Subject / Topic (Mandatory) */}
              <div className="space-y-1.5">
                <label
                  htmlFor={subjectInputId}
                  className="block text-xs font-bold text-slate-700"
                >
                  Subject / Topic <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <BookOpen
                    size={15}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      subject.trim() ? "text-orange-500" : "text-gray-400"
                    }`}
                  />
                  <input
                    ref={subjectInputRef}
                    id={subjectInputId}
                    name="subject"
                    type="text"
                    required
                    minLength={2}
                    maxLength={150}
                    value={subject}
                    aria-invalid={showSubjectError ? "true" : "false"}
                    aria-describedby={showSubjectError ? subjectErrorId : undefined}
                    onChange={(e) => setSubject(e.target.value)}
                    onBlur={() => setTouched((prev) => ({ ...prev, subject: true }))}
                    placeholder="e.g., DSA, Python Tuple, Aptitude..."
                    className={`w-full h-11 border rounded-xl pl-9 pr-3.5 py-2 text-xs sm:text-sm text-gray-800 bg-white focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all shadow-2xs ${
                      showSubjectError ? "border-rose-400" : "border-gray-200 hover:border-orange-400"
                    }`}
                  />
                </div>
                {showSubjectError && (
                  <p id={subjectErrorId} className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                    <AlertCircle size={12} />
                    {subjectError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Step 2: Evaluation Questions / Star Marking */}
          <div
            ref={ratingsSectionRef}
            className="rounded-2xl border border-slate-200/70 bg-slate-50/50 p-3.5 sm:p-4 space-y-3"
          >
            {teacherIds.length === 0 ? (
              <div className="py-6 px-4 rounded-xl bg-white border border-dashed border-slate-200 text-center space-y-1.5">
                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center mx-auto">
                  <Star size={17} />
                </div>
                <p className="text-xs font-bold text-slate-700">
                  Evaluation Questions
                </p>
                <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                  Select teacher(s) above to load the evaluation questions configured for their department.
                </p>
              </div>
            ) : teacherQuestionsFetching && questions.length === 0 ? (
              <div className="py-6 px-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-500 font-medium text-center animate-pulse">
                Loading evaluation questions...
              </div>
            ) : questions.length > 0 ? (
              (() => {
                const ratedValues = questions
                  .map((q) => Number(questionRatings[String(q._id || q.id)]))
                  .filter((v) => v >= 1 && v <= 5);
                const ratedCount = ratedValues.length;
                const overallAvg =
                  ratedCount > 0
                    ? ratedValues.reduce((sum, v) => sum + v, 0) / ratedCount
                    : 0;
                const overallTheme = getRatingTheme(Math.round(overallAvg));

                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-orange-100 text-orange-700 text-[10px] font-black flex items-center justify-center">
                          02
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-slate-700">
                          Evaluation Questions <span className="text-rose-500" aria-hidden="true">*</span>
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border shadow-2xs ${overallTheme.badge}`}
                      >
                        <Star size={11} className={overallTheme.star} />
                        <span>
                          {ratedCount === 0
                            ? `0/${questions.length} rated`
                            : ratedCount < questions.length
                            ? `${ratedCount}/${questions.length} rated · ${overallAvg.toFixed(1)}/5`
                            : `Overall: ${overallAvg.toFixed(1)}/5`}
                        </span>
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {questions.map((q, idx) => {
                        const qKey = String(q._id || q.id);
                        const currentVal = Number(questionRatings[qKey]) || 0;
                        const isUnrated = !(currentVal >= 1 && currentVal <= 5);
                        const showMissing = showRatingError && isUnrated;
                        const ratingTheme = getRatingTheme(currentVal);
                        return (
                          <fieldset
                            key={qKey}
                            data-unrated={isUnrated ? "true" : "false"}
                            className={`p-3.5 rounded-xl border space-y-2.5 transition-all shadow-2xs ${
                              showMissing
                                ? "bg-rose-50/50 border-rose-300"
                                : "bg-white border-slate-200/80 hover:border-slate-300"
                            }`}
                          >
                            <legend className="text-xs font-semibold text-slate-800 leading-snug float-left w-full mb-2">
                              <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-orange-50 text-orange-600 text-[10px] font-black mr-2">
                                Q{idx + 1}
                              </span>
                              <span>{q.text}</span>
                              {isUnrated ? (
                                showMissing ? (
                                  <span className="text-[10.5px] font-bold ml-1.5 text-rose-600">
                                    (Select rating)
                                  </span>
                                ) : (
                                  <span className="text-rose-500 ml-1" aria-hidden="true">*</span>
                                )
                              ) : (
                                <span className={`text-[10.5px] font-bold ml-1.5 ${ratingTheme.labelText}`}>
                                  ({RATING_LABELS[currentVal]})
                                </span>
                              )}
                            </legend>
                            <div className="clear-both grid grid-cols-5 gap-1.5 sm:gap-2">
                              {[1, 2, 3, 4, 5].map((starVal) => {
                                const isSelected = currentVal === starVal;
                                const isFilled = !isUnrated && starVal <= currentVal;
                                return (
                                  <label
                                    key={starVal}
                                    className={`flex items-center justify-center gap-1 min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-all active:scale-[0.97] ${
                                      isSelected
                                        ? ratingTheme.selected
                                        : isFilled
                                        ? ratingTheme.filled
                                        : "bg-slate-50/70 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-700"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`question_${qKey}`}
                                      value={starVal}
                                      checked={isSelected}
                                      onChange={() => {
                                        setQuestionRatings((prev) => ({
                                          ...prev,
                                          [qKey]: starVal,
                                        }));
                                        setTouched((prev) => ({ ...prev, rating: true }));
                                      }}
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
                );
              })()
            ) : (
              (() => {
                const hasSessionRating = rating >= 1 && rating <= 5;
                const sessionTheme = getRatingTheme(rating);
                return (
                  <fieldset
                    data-unrated={!hasSessionRating ? "true" : "false"}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      showRatingError
                        ? "border-rose-300 bg-rose-50/40"
                        : "border-slate-200/80 bg-white"
                    }`}
                  >
                    <legend className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2 float-left w-full flex items-center justify-between">
                      <span>
                        Session Rating <span className="text-rose-500" aria-hidden="true">*</span>
                      </span>
                      {hasSessionRating && (
                        <span className={`text-[11px] font-bold normal-case tracking-normal ${sessionTheme.labelText}`}>
                          {RATING_LABELS[rating]} ({rating}/5)
                        </span>
                      )}
                    </legend>
                    <div className="clear-both grid grid-cols-5 gap-1.5 sm:gap-2">
                      {[1, 2, 3, 4, 5].map((starVal) => {
                        const isSelected = rating === starVal;
                        const isFilled = hasSessionRating && starVal <= rating;
                        return (
                          <label
                            key={starVal}
                            className={`flex items-center justify-center gap-1 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-all active:scale-[0.97] ${
                              isSelected
                                ? sessionTheme.selected
                                : isFilled
                                ? sessionTheme.filled
                                : "bg-slate-50/70 text-slate-500 border-slate-200 hover:bg-slate-100 hover:text-slate-700"
                            }`}
                          >
                            <input
                              type="radio"
                              name="rating"
                              value={starVal}
                              checked={isSelected}
                              onChange={() => {
                                setRating(starVal);
                                setTouched((prev) => ({ ...prev, rating: true }));
                              }}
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
                );
              })()
            )}
            {showRatingError && (
              <p className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {ratingError}
              </p>
            )}
          </div>

          {/* Step 3: Feedback Message (Optional, max 100 words) */}
          <div className="rounded-2xl border border-slate-200/70 bg-slate-50/50 p-3.5 sm:p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-orange-100 text-orange-700 text-[10px] font-black flex items-center justify-center">
                  03
                </span>
                <label
                  htmlFor={feedbackInputId}
                  className="text-xs font-black uppercase tracking-wider text-slate-700"
                >
                  Your Feedback{" "}
                  <span className="text-[11px] font-normal normal-case tracking-normal text-slate-400">
                    (Optional)
                  </span>
                </label>
              </div>
              <span
                className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full border ${
                  feedbackWordCount >= MAX_FEEDBACK_WORDS
                    ? "bg-orange-50 text-orange-600 border-orange-200"
                    : "bg-white text-slate-500 border-slate-200"
                }`}
              >
                {feedbackWordCount}/{MAX_FEEDBACK_WORDS} words
              </span>
            </div>
            <textarea
              ref={feedbackTextareaRef}
              id={feedbackInputId}
              name="feedback"
              rows={3}
              maxLength={2000}
              value={feedbackText}
              aria-invalid={showFeedbackError ? "true" : "false"}
              aria-describedby={showFeedbackError ? feedbackErrorId : undefined}
              onChange={(e) => {
                const nextVal = e.target.value;
                if (countWords(nextVal) <= MAX_FEEDBACK_WORDS) {
                  setFeedbackText(nextVal);
                } else {
                  setFeedbackText(
                    nextVal.trim().split(/\s+/).slice(0, MAX_FEEDBACK_WORDS).join(" ")
                  );
                }
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, feedback: true }))}
              placeholder="Write your feedback about today's slot lecture, teaching clarity, doubts solved, etc. (max 100 words)..."
              className={`w-full border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-gray-800 bg-white focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all resize-y shadow-2xs ${
                showFeedbackError ? "border-rose-400" : "border-gray-200"
              }`}
            />
            {showFeedbackError && (
              <p id={feedbackErrorId} className="text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {feedbackError}
              </p>
            )}
          </div>

          {/* Actions Bar */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
            <p className="text-[11px] text-slate-400 font-medium">
              {teacherIds.length > 0
                ? `${teacherIds.length} teacher${teacherIds.length > 1 ? "s" : ""} selected for this slot`
                : "Select teacher(s), enter topic, and rate all questions to submit"}
            </p>
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={resetFormState}
                disabled={isSubmitting || isFormLocked}
                className={`${buttonStyles.cancel} w-full sm:w-auto px-4 py-2.5 min-h-[42px] text-xs flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                <RotateCcw size={13} />
                <span>Clear</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting || isFormLocked}
                className={`${buttonStyles.primary} w-full sm:w-auto px-5 py-2.5 min-h-[42px] text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5`}
              >
                <Send size={13} />
                <span>
                  {isSubmitting
                    ? "Submitting..."
                    : isSelectedSlotSubmitted
                    ? "Already Submitted"
                    : !isSelectedSlotWindowOpen
                    ? "Window Closed"
                    : "Submit Feedback"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

// ── Main Page Component ──────────────────────────────────────────────────────
export default function StudentFeedback() {
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [clockSkewMs, setClockSkewMs] = useState(0);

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
    refetchOnMountOrArgChange: true,
  });
  const [submitMyFeedback] = useSubmitMyFeedbackMutation();

  const feedbacks = useMemo(() => feedbacksRes?.data || [], [feedbacksRes?.data]);
  const rawSlots = useMemo(() => slotsRes?.data || [], [slotsRes?.data]);
  const slotsDepartmentName = slotsRes?.departmentName || "";

  // Anchor student UI clock strictly to server IST time so device timezone/clock skew never mismatches
  useEffect(() => {
    if (
      slotsRes?.serverTodayDate &&
      Number.isFinite(Number(slotsRes?.serverCurrentMinutes))
    ) {
      const [y, m, d] = String(slotsRes.serverTodayDate).split("-").map(Number);
      if (y && m && d) {
        const serverIstMs =
          Date.UTC(y, m - 1, d, 0, 0, 0) +
          Number(slotsRes.serverCurrentMinutes) * 60 * 1000;
        const browserAsIstMs = Date.now() + IST_OFFSET_MS;
        setClockSkewMs(serverIstMs - browserAsIstMs);
      }
    }
  }, [slotsRes?.serverTodayDate, slotsRes?.serverCurrentMinutes]);

  // Keep live clock updated every 15 seconds so slot windows unlock/lock promptly
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 15 * 1000);
    return () => clearInterval(timer);
  }, []);

  const { dateKey: todayDate, minutes: currentMinutes } = useMemo(
    () => getIstParts(nowMs + clockSkewMs),
    [nowMs, clockSkewMs]
  );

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

  const faculties = useMemo(
    () =>
      (facultiesRes?.data || []).filter(
        (fac) => getFacultyCategory(fac).key !== "leadership"
      ),
    [facultiesRes?.data]
  );

  const activeSlotId = useMemo(() => {
    if (selectedSlotId && slots.some((s) => s.id === selectedSlotId)) {
      return selectedSlotId;
    }
    const openUnsubmitted = slots.find((s) => s.isFeedbackWindowOpen && s.submittedCount === 0);
    if (openUnsubmitted) return openUnsubmitted.id;
    const anyUnsubmitted = slots.find((s) => s.submittedCount === 0);
    return anyUnsubmitted?.id || slots[0]?.id || "";
  }, [selectedSlotId, slots]);

  const handleAddFeedback = async (payload) => {
    await submitMyFeedback(payload).unwrap();
    refetchSlots();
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
        {/* ── 1. Modern Hero Header Card (Matching Student Portal Theme) ── */}
        <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl shadow-xs overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-orange-500 via-amber-500 to-orange-400" />
          <div className="p-4 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                    Teacher Feedback
                  </h2>
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full border shadow-2xs bg-orange-50 text-orange-700 border-orange-200">
                    {slotsDepartmentName ? `${slotsDepartmentName} · ${slots.length} Slots` : `${slots.length} Slots`}
                  </span>
                </div>
                <p className="text-xs text-slate-500 font-medium">
                  Submit confidential slot-wise feedback anytime after the 1st slot ends until 11:59 PM each day.
                </p>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-200/80 text-xs font-bold self-start md:self-auto shrink-0">
                <Calendar size={13} className="text-orange-500" />
                <span>{formatDateLabel(todayDate)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* ── 2. Side-by-Side Slots (Left) & Feedback Form (Right) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Left: Lecture Slots List */}
          <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xs space-y-3.5 lg:sticky lg:top-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                  <Clock size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 tracking-tight">
                    Today&apos;s Lecture Slots
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium">
                    {slotsDepartmentName
                      ? `Synced from ${slotsDepartmentName} Daily Schedule`
                      : "Choose a slot to evaluate"}
                  </p>
                </div>
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${
                slots.length === 4 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              } lg:grid-cols-1 gap-2.5`}
            >
              {slots.map((slot, idx) => {
                const hasSubmitted = slot.submittedCount > 0;
                const isOpen = slot.isFeedbackWindowOpen;
                const isSelected = activeSlotId === slot.id;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      refetchSlots();
                      setSelectedSlotId(slot.id);
                    }}
                    className={`w-full text-left rounded-2xl border p-3.5 transition-all cursor-pointer group relative overflow-hidden ${
                      isSelected
                        ? "fb-slot-selected border-orange-500 bg-gradient-to-br from-orange-50/90 via-white to-amber-50/40 ring-2 ring-orange-500/15 shadow-sm"
                        : hasSubmitted
                        ? "border-emerald-200/80 bg-emerald-50/25 hover:border-emerald-300"
                        : isOpen
                        ? "border-orange-200/80 bg-orange-50/20 hover:border-orange-300"
                        : "border-slate-200/80 bg-slate-50/40 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-orange-500" />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 ${
                            hasSubmitted
                              ? "bg-emerald-100 text-emerald-700"
                              : isSelected
                              ? "bg-orange-500 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {hasSubmitted ? <CheckCircle2 size={13} /> : `0${idx + 1}`}
                        </span>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                          {slot.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {hasSubmitted ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                            <span>Submitted</span>
                          </span>
                        ) : isOpen ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                            <span>Open</span>
                          </span>
                        ) : slot.isBeforeWindow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <span>Opens {slot.feedbackStartLabel}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200/80">
                            <span>Closed</span>
                          </span>
                        )}
                        <ChevronRight
                          size={14}
                          className={`hidden lg:block transition-transform ${
                            isSelected
                              ? "text-orange-500 translate-x-0.5"
                              : "text-slate-300 group-hover:text-slate-400"
                          }`}
                        />
                      </div>
                    </div>

                    <div className="mt-2.5 pl-8 space-y-1">
                      <p className="text-[11px] font-semibold text-slate-500 truncate">
                        Lecture: <span className="text-slate-700">{slot.time}</span>
                      </p>
                      <p className="text-[11px] font-bold text-orange-700 truncate">
                        Window: {slot.feedbackStartLabel} – {slot.feedbackEndLabel}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Inline Feedback Form */}
          <div className="lg:col-span-8 min-w-0">
            <FeedbackFormPanel
              slotId={activeSlotId}
              slots={slots}
              faculties={faculties}
              facultiesLoading={facultiesLoading}
              todayDate={todayDate}
              existingFeedbacks={feedbacks}
              onSubmitFeedback={handleAddFeedback}
            />
          </div>
        </div>
      </div>
    </>
  );
}
