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
      selected: "bg-[#F97316] text-white border-[#F97316] shadow-2xs",
      filled: "bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA] hover:bg-[#FFEDD5]",
      labelText: "text-[#EA580C]",
      badge: "bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]",
      star: "fill-[#F97316] text-[#F97316]",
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
        className={`w-full h-11 flex items-center justify-between gap-2 px-3.5 text-xs sm:text-sm border rounded-xl bg-white font-medium transition-all shadow-2xs focus:outline-none cursor-pointer ${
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
  const subjectInputRef = useRef(null);
  const ratingsSectionRef = useRef(null);
  const feedbackTextareaRef = useRef(null);

  const titleId = useId();
  const teacherLabelId = useId();
  const teacherErrorId = useId();
  const subjectInputId = useId();
  const subjectErrorId = useId();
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
    skip: !isOpen || sortedTeacherIds.length === 0,
  });

  useEffect(() => {
    if (isOpen && sortedTeacherIds.length > 0) {
      refetchTeacherQuestions();
    }
  }, [isOpen, sortedTeacherIds, refetchTeacherQuestions]);

  const questions = useMemo(() => {
    if (teacherIds.length === 0) return [];
    return (teacherQuestionsRes?.data || []).filter((q) => q.isActive !== false);
  }, [teacherIds.length, teacherQuestionsRes?.data]);

  // Reset form state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSlotId(defaultSlotId);
    setTeacherIds([]);
    setSubject("");
    setRating(0);
    setQuestionRatings({});
    setFeedbackText("");
    setIsSubmitting(false);
    setTouched({ slotId: false, teacherId: false, subject: false, rating: false, feedback: false });
    setSubmitAttempted(false);
  }, [isOpen, defaultSlotId]);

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
      handleClose();
    } catch (err) {
      const msg = err?.data?.message || err?.message || "Failed to submit feedback. Please try again.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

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

          {/* 2. Teacher Selection (Software Searchable Multi-Select Dropdown) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span
                id={teacherLabelId}
                className="block text-xs font-bold text-gray-700"
              >
                Select Teacher(s) <span className="text-rose-500" aria-hidden="true">*</span>{" "}
                <span className="text-[10.5px] font-normal text-gray-400">
                  (Multiple allowed)
                </span>
              </span>
              <span className="text-[10px] font-semibold text-gray-400">
                {faculties.length} available
              </span>
            </div>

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

          {/* 3. Subject / Topic (Mandatory) */}
          <div>
            <label
              htmlFor={subjectInputId}
              className="block text-xs font-bold text-gray-700 mb-1.5"
            >
              Subject / Topic <span className="text-rose-500" aria-hidden="true">*</span>
            </label>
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
              className={`w-full h-11 border rounded-xl px-3.5 py-2 text-xs sm:text-sm text-gray-800 bg-white focus:border-orange-400 transition-all ${
                showSubjectError ? "border-rose-400" : "border-gray-200"
              }`}
            />
            {showSubjectError && (
              <p id={subjectErrorId} className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {subjectError}
              </p>
            )}
          </div>

          {/* 4. Question-wise Star Marking (Configured by SuperAdmin) */}
          <div ref={ratingsSectionRef}>
          {teacherIds.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-gray-500 font-medium text-center">
              Select teacher(s) above to load evaluation questions for their department.
            </div>
          ) : teacherQuestionsFetching && questions.length === 0 ? (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-gray-500 font-medium text-center">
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-gray-700">
                      Evaluation Questions <span className="text-rose-500" aria-hidden="true">*</span>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${overallTheme.badge}`}
                    >
                      <Star size={11} className={overallTheme.star} />
                      <span>
                        {ratedCount === 0
                          ? `0/${questions.length} rated`
                          : ratedCount < questions.length
                          ? `${ratedCount}/${questions.length} • ${overallAvg.toFixed(1)}/5`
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
                          className={`p-3 rounded-xl border space-y-2 transition-colors ${
                            showMissing
                              ? "bg-rose-50/40 border-rose-300"
                              : "bg-gray-50/80 border-gray-200/80"
                          }`}
                        >
                          <legend className="text-xs font-semibold text-gray-800 leading-snug float-left w-full mb-1.5">
                            <span className="text-orange-600 font-black mr-1.5">Q{idx + 1}.</span>
                            <span>{q.text}</span>
                            {isUnrated ? (
                              showMissing ? (
                                <span className="text-[10px] font-bold ml-1.5 text-rose-600">
                                  (Select rating)
                                </span>
                              ) : (
                                <span className="text-rose-500 ml-1" aria-hidden="true">*</span>
                              )
                            ) : (
                              <span className={`text-[10px] font-bold ml-1.5 ${ratingTheme.labelText}`}>
                                ({RATING_LABELS[currentVal]})
                              </span>
                            )}
                          </legend>
                          <div className="clear-both grid grid-cols-5 gap-1.5">
                            {[1, 2, 3, 4, 5].map((starVal) => {
                              const isSelected = currentVal === starVal;
                              const isFilled = !isUnrated && starVal <= currentVal;
                              return (
                                <label
                                  key={starVal}
                                  className={`flex items-center justify-center gap-1 min-h-[36px] rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                                    isSelected
                                      ? ratingTheme.selected
                                      : isFilled
                                      ? ratingTheme.filled
                                      : "bg-white text-gray-500 border-gray-200 hover:bg-gray-100"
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
                  className={showRatingError ? "p-3 rounded-xl border border-rose-300 bg-rose-50/40" : ""}
                >
                  <legend className="text-xs font-bold text-gray-700 mb-1.5">
                    Session Rating <span className="text-rose-500" aria-hidden="true">*</span>
                    {hasSessionRating && (
                      <span className={`font-semibold ml-1.5 ${sessionTheme.labelText}`}>
                        ({RATING_LABELS[rating]})
                      </span>
                    )}
                  </legend>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((starVal) => {
                      const isSelected = rating === starVal;
                      const isFilled = hasSessionRating && starVal <= rating;
                      return (
                        <label
                          key={starVal}
                          className={`flex items-center justify-center gap-1 min-h-[42px] rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                            isSelected
                              ? sessionTheme.selected
                              : isFilled
                              ? sessionTheme.filled
                              : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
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
            <p className="mt-1.5 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
              <AlertCircle size={12} />
              {ratingError}
            </p>
          )}
          </div>

          {/* 5. Feedback Message (Optional, max 100 words) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor={feedbackInputId}
                className="block text-xs font-bold text-gray-700"
              >
                Your Feedback <span className="text-gray-400 font-normal">(Optional)</span>
              </label>
              <span
                className={`text-[10px] font-semibold ${
                  feedbackWordCount >= MAX_FEEDBACK_WORDS ? "text-orange-600" : "text-gray-400"
                }`}
              >
                {feedbackWordCount}/{MAX_FEEDBACK_WORDS} words
              </span>
            </div>
            <textarea
              ref={feedbackTextareaRef}
              id={feedbackInputId}
              name="feedback"
              rows={4}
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
              className={`w-full border rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-gray-800 bg-white focus:border-orange-400 transition-all resize-y ${
                showFeedbackError ? "border-rose-400" : "border-gray-200"
              }`}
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
