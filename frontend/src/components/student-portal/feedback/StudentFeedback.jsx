/* eslint-disable react/prop-types */
import { useState, useMemo, useEffect, useRef, useId } from "react";
import { toast } from "react-toastify";
import {
  MessageSquare,
  Plus,
  Clock,
  CheckCircle2,
  Star,
  UserCheck,
  Calendar,
  Search,
  X,
  BookOpen,
  AlertCircle,
  Users,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import { MdCheck } from "react-icons/md";
import {
  useGetFacultiesQuery,
  useGetMyStudentProfileQuery,
} from "../../../redux/api/studentApi";
import { getFacultyCategory } from "../faculty/StudentFaculty";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import ActiveFilterChips from "../../shared/search-export/ActiveFilterChips";
import EmptyState from "../../shared/empty-state/EmptyState";

const DEFAULT_LECTURE_SLOTS = [
  {
    id: "slot_1",
    title: "Slot 1",
    time: "10:00 AM to 11:20 AM",
    startMinutes: 10 * 60,
    endMinutes: 11 * 60 + 20,
    endLabel: "11:20 AM",
  },
  {
    id: "slot_2",
    title: "Slot 2",
    time: "12:00 PM to 01:30 PM",
    startMinutes: 12 * 60,
    endMinutes: 13 * 60 + 30,
    endLabel: "01:30 PM",
  },
  {
    id: "slot_3",
    title: "Slot 3",
    time: "01:50 PM to 03:30 PM",
    startMinutes: 13 * 60 + 50,
    endMinutes: 15 * 60 + 30,
    endLabel: "03:30 PM",
  },
];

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

const getFeedbackStorageKey = (studentId) =>
  studentId ? `student_feedbacks_${studentId}` : "student_feedbacks_local";

const readStoredFeedbacks = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeStoredFeedbacks = (storageKey, items) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // ignore quota errors
  }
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
  const slotLabelId = useId();
  const teacherLabelId = useId();
  const teacherErrorId = useId();
  const subjectInputId = useId();
  const feedbackInputId = useId();
  const feedbackErrorId = useId();
  const slotErrorId = useId();

  const defaultSlotId = useMemo(() => {
    if (initialSlotId) return initialSlotId;
    const endedOrOpen = [...slots].reverse().find((s) => s.isFeedbackWindowOpen);
    return endedOrOpen?.id || slots[0]?.id || "slot_1";
  }, [initialSlotId, slots]);

  const [slotId, setSlotId] = useState(defaultSlotId);
  const [teacherId, setTeacherId] = useState("");
  const [subject, setSubject] = useState("");
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState({ slotId: false, teacherId: false, feedback: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Reset form state whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSlotId(defaultSlotId);
    setTeacherId("");
    setSubject("");
    setRating(5);
    setFeedbackText("");
    setIsSubmitting(false);
    setTouched({ slotId: false, teacherId: false, feedback: false });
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

  const slotDropdownOptions = useMemo(
    () =>
      slots.map((s) => ({
        value: s.id,
        label: `${s.title} (${s.time}) — ${
          s.hasEnded ? "Slot Ended" : s.isEndingSoon ? "Ending Soon" : "Upcoming"
        }`,
      })),
    [slots]
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === slotId) || slots[0] || null,
    [slots, slotId]
  );

  const selectedTeacher = useMemo(
    () => faculties.find((f) => String(f._id) === String(teacherId)) || null,
    [faculties, teacherId]
  );

  const slotError = !slotId ? "Please select a lecture slot." : "";
  const teacherError = !teacherId ? "Please select a teacher for your feedback." : "";
  const trimmedFeedback = feedbackText.trim();
  const feedbackError = !trimmedFeedback
    ? "Please enter your feedback message."
    : trimmedFeedback.length < 3
    ? "Feedback must be at least 3 characters."
    : "";

  const showSlotError = (touched.slotId || submitAttempted) && Boolean(slotError);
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setSubmitAttempted(true);

    if (slotError) return;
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
      (item) =>
        item.feedbackDate === todayDate &&
        item.slotId === effectiveSlotId &&
        String(item.teacherId?._id || item.teacherId) === String(teacherId)
    );

    if (duplicate) {
      toast.error(
        `You have already submitted feedback for ${selectedTeacher?.name || "this teacher"} in ${
          selectedSlot?.title || effectiveSlotId
        } today.`
      );
      return;
    }

    setIsSubmitting(true);
    onSubmitFeedback({
      _id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      teacherId: selectedTeacher
        ? {
            _id: selectedTeacher._id,
            name: selectedTeacher.name,
            role: selectedTeacher.role || "",
            position: selectedTeacher.position || "",
            profileImage: selectedTeacher.profileImage || "",
            departmentId: selectedTeacher.departmentId || null,
          }
        : teacherId,
      teacherName: selectedTeacher?.name || "Teacher",
      teacherRole: selectedTeacher?.role || "",
      teacherPosition: selectedTeacher?.position || "",
      teacherDepartment: selectedTeacher?.departmentId?.name || "",
      slotId: effectiveSlotId,
      slotTitle: selectedSlot?.title || effectiveSlotId,
      slotTime: selectedSlot?.time || "",
      feedbackDate: todayDate,
      subject: subject.trim(),
      rating,
      feedback: trimmedFeedback,
      createdAt: new Date().toISOString(),
    });

    toast.success(`Feedback submitted for ${selectedTeacher?.name || "teacher"}!`);
    setIsSubmitting(false);
    handleClose();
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
      className="m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-2xl sm:rounded-3xl border border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-xs overflow-hidden"
    >
      <div className="flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <MessageSquare size={18} />
            </div>
            <div>
              <h1 id={titleId} className="text-sm sm:text-base font-bold text-gray-900">
                Give Teacher Feedback
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-500">
                Submit feedback at the end of a lecture slot
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close feedback modal"
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto flex-1 px-4 sm:px-6 py-4 space-y-4">
          {/* 1. Slot Selection (Software SelectDropdown) */}
          <div>
            <span
              id={slotLabelId}
              className="block text-xs font-bold text-gray-700 mb-1.5"
            >
              Lecture Slot <span className="text-rose-500" aria-hidden="true">*</span>
            </span>
            <SelectDropdown
              value={slotId}
              onChange={(val) => {
                setSlotId(val);
                setTouched((prev) => ({ ...prev, slotId: true }));
              }}
              options={slotDropdownOptions}
              placeholder="Select Lecture Slot"
              direction="down"
              usePortal={false}
              buttonClassName="w-full h-11 flex items-center justify-between gap-2 px-3.5 text-xs sm:text-sm border border-gray-200 hover:border-orange-400 bg-white rounded-xl text-gray-800 font-medium transition-all shadow-2xs focus:outline-none cursor-pointer"
              menuClassName="w-full text-xs sm:text-sm shadow-xl"
            />
            {showSlotError && (
              <p id={slotErrorId} className="mt-1 text-[11px] font-semibold text-rose-600 flex items-center gap-1">
                <AlertCircle size={12} />
                {slotError}
              </p>
            )}
            {selectedSlot && !selectedSlot.isFeedbackWindowOpen && (
              <p className="mt-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200/70 rounded-xl px-3 py-1.5 flex items-center gap-1.5">
                <Clock size={13} className="shrink-0 text-amber-600" />
                <span>
                  This slot is scheduled to end at{" "}
                  <strong>{selectedSlot.endLabel || "slot end"}</strong>. Feedback is meant to be given at the end of each slot.
                </span>
              </p>
            )}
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

          {/* 4. Star Rating */}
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
          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 min-h-[42px] text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 min-h-[42px] text-xs font-bold text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 rounded-xl transition-all shadow-xs disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
            >
              {isSubmitting ? "Submitting..." : "Submit Feedback"}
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
  const [dateFilter, setDateFilter] = useState("all"); // "all" | "today"
  const [slotFilter, setSlotFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [now, setNow] = useState(() => new Date());

  const { data: profileRes } = useGetMyStudentProfileQuery();
  const { data: facultiesRes, isLoading: facultiesLoading } = useGetFacultiesQuery();

  const rawStoredStudent = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("studentData") || "{}");
    } catch {
      return {};
    }
  }, []);

  const studentId = profileRes?.data?._id || rawStoredStudent?._id || rawStoredStudent?.id || "";
  const storageKey = useMemo(() => getFeedbackStorageKey(studentId), [studentId]);

  const [feedbacks, setFeedbacks] = useState(() => readStoredFeedbacks(storageKey));

  // Sync feedbacks when storageKey resolves after profile loads
  useEffect(() => {
    setFeedbacks(readStoredFeedbacks(storageKey));
  }, [storageKey]);

  // Keep slot-end indicators fresh every minute
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const todayDate = useMemo(() => getTodayKey(now), [now]);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots = useMemo(() => {
    return DEFAULT_LECTURE_SLOTS.map((slot) => {
      const slotFeedbacks = feedbacks.filter(
        (f) => f.feedbackDate === todayDate && f.slotId === slot.id
      );
      const hasEnded = currentMinutes >= slot.endMinutes;
      const isEndingSoon =
        currentMinutes >= slot.endMinutes - 15 && currentMinutes < slot.endMinutes;
      const isFeedbackWindowOpen = hasEnded || isEndingSoon;

      return {
        ...slot,
        hasEnded,
        isEndingSoon,
        isFeedbackWindowOpen,
        submittedFeedbacks: slotFeedbacks,
        submittedCount: slotFeedbacks.length,
      };
    });
  }, [feedbacks, todayDate, currentMinutes]);

  const stats = useMemo(() => {
    const todayCount = feedbacks.filter((f) => f.feedbackDate === todayDate).length;
    const uniqueTeachers = new Set(
      feedbacks.map((f) => String(f.teacherId?._id || f.teacherId || ""))
    ).size;
    return {
      total: feedbacks.length,
      todayCount,
      uniqueTeachers,
    };
  }, [feedbacks, todayDate]);

  const faculties = useMemo(() => facultiesRes?.data || [], [facultiesRes?.data]);

  const dateFilterOptions = useMemo(
    () => [
      { value: "all", label: `All Feedbacks (${stats.total})` },
      { value: "today", label: `Today (${stats.todayCount})` },
    ],
    [stats.total, stats.todayCount]
  );

  const slotFilterOptions = useMemo(
    () => [
      { value: "all", label: "All Slots" },
      ...DEFAULT_LECTURE_SLOTS.map((s) => ({
        value: s.id,
        label: s.title,
      })),
    ],
    []
  );

  const hasActiveFilters = dateFilter !== "all" || slotFilter !== "all" || Boolean(searchQuery.trim());

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (dateFilter !== "all") {
      chips.push({
        key: "date",
        label: "Period",
        value: dateFilter,
        displayValue: "Today",
        onRemove: () => setDateFilter("all"),
      });
    }
    if (slotFilter !== "all") {
      const slotLabel = DEFAULT_LECTURE_SLOTS.find((s) => s.id === slotFilter)?.title || slotFilter;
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
  }, [dateFilter, slotFilter, searchQuery]);

  const resetFilters = () => {
    setDateFilter("all");
    setSlotFilter("all");
    setSearchQuery("");
  };

  const handleAddFeedback = (newFeedback) => {
    setFeedbacks((prev) => {
      const updated = [newFeedback, ...prev];
      writeStoredFeedbacks(storageKey, updated);
      return updated;
    });
  };

  const openModalForSlot = (slotId = "") => {
    setSelectedSlotForModal(slotId);
    setModalOpen(true);
  };

  const filteredFeedbacks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return feedbacks.filter((item) => {
      if (dateFilter === "today" && item.feedbackDate !== todayDate) return false;
      if (slotFilter !== "all" && item.slotId !== slotFilter) return false;
      if (q) {
        const tName = (item.teacherId?.name || item.teacherName || "").toLowerCase();
        const fText = (item.feedback || "").toLowerCase();
        const subj = (item.subject || "").toLowerCase();
        const sTitle = (item.slotTitle || "").toLowerCase();
        if (!tName.includes(q) && !fText.includes(q) && !subj.includes(q) && !sTitle.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [feedbacks, dateFilter, todayDate, slotFilter, searchQuery]);

  return (
    <>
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
                  {stats.total}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                Share slot-wise feedback for your teachers at the end of every lecture slot
              </p>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => openModalForSlot("")}
                className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-all duration-200 whitespace-nowrap shadow-xs cursor-pointer active:scale-98"
              >
                <Plus size={16} />
                <span>Give Feedback</span>
              </button>
            </div>
          </div>

          {/* Stat Pills */}
          <div className="mt-3.5 pt-3 border-t border-gray-100/80">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-2.5">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50/80 border border-orange-100">
                <MessageSquare size={13} className="text-orange-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-orange-700 truncate">
                  {stats.total} Total Feedbacks
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-100">
                <CheckCircle2 size={13} className="text-emerald-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-emerald-700 truncate">
                  {stats.todayCount} Submitted Today
                </span>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50/80 border border-amber-100">
                <UserCheck size={13} className="text-amber-500 shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold text-amber-700 truncate">
                  {stats.uniqueTeachers} Teachers Reviewed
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
              Feedback opens at the end of each slot — select a slot to submit feedback
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gray-100 text-gray-700 border border-gray-200 text-[11px] font-bold">
            <Calendar size={12} className="text-orange-500" />
            <span>{formatDateLabel(todayDate)}</span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-gray-900">
                        {slot.title}
                      </h4>
                      <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
                        {slot.time}
                      </p>
                    </div>

                    {hasSubmitted ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0">
                        <CheckCircle2 size={11} />
                        <span>Submitted ({slot.submittedCount})</span>
                      </span>
                    ) : isOpen ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                        <span>{slot.hasEnded ? "Slot Ended · Open" : "Ending Soon · Open"}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 shrink-0">
                        <Clock size={10} />
                        <span>Ends {slot.endLabel}</span>
                      </span>
                    )}
                  </div>

                  {/* Already submitted preview inside slot card */}
                  {hasSubmitted && (
                    <div className="space-y-1 pt-1.5 border-t border-emerald-200/60">
                      {slot.submittedFeedbacks.map((sf) => (
                        <div key={sf._id} className="flex items-center justify-between text-[11px] text-emerald-800">
                          <span className="font-semibold truncate pr-2">
                            To: {sf.teacherName}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 shrink-0">
                            <Star size={11} className="fill-amber-400 text-amber-400" />
                            {sf.rating || 5}/5
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openModalForSlot(slot.id)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    hasSubmitted
                      ? "bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50"
                      : isOpen
                      ? "bg-orange-500 text-white hover:bg-orange-600 shadow-2xs"
                      : "bg-white text-gray-700 border border-gray-200 hover:border-orange-300 hover:text-orange-600"
                  }`}
                >
                  <Plus size={14} />
                  <span>{hasSubmitted ? "Give Another Feedback" : "Give Slot Feedback"}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 3. Standard Search & Filter Toolbar (Matches StudentTasks) ── */}
      <div className="bg-white border border-gray-200 rounded-2xl p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Left: Prominent Searchbar */}
          <search className="relative flex-1 max-w-full md:max-w-md">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
            />
            <input
              type="text"
              aria-label="Search submitted feedbacks"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by teacher, subject, slot, or feedback..."
              className="w-full h-10 pl-10 pr-9 text-xs sm:text-sm bg-gray-50/70 border border-gray-200 rounded-xl focus:outline-none focus:border-orange-500 focus:bg-white focus:ring-2 focus:ring-orange-500/10 transition placeholder:text-gray-400 font-medium text-gray-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded-full hover:bg-gray-100 transition cursor-pointer"
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </search>

          {/* Right: Software SelectDropdown Filters + Reset */}
          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap sm:flex-nowrap">
            <SelectDropdown
              value={dateFilter}
              onChange={(val) => setDateFilter(val || "all")}
              options={dateFilterOptions}
              placeholder="All Feedbacks"
              align="right"
              className="w-full sm:w-48"
              buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
            />

            <SelectDropdown
              value={slotFilter}
              onChange={(val) => setSlotFilter(val || "all")}
              options={slotFilterOptions}
              placeholder="All Slots"
              align="right"
              className="w-full sm:w-40"
              buttonClassName="h-10 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs sm:text-sm text-gray-700 font-medium transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 px-3 items-center justify-center gap-1.5 text-xs font-bold text-orange-600 hover:text-orange-700 bg-orange-50 hover:bg-orange-100 rounded-xl border border-orange-200/80 transition cursor-pointer active:scale-95 shrink-0"
                title="Reset all filters"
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

      {/* ── 4. Submitted Feedback History (What Feedback & To Whom) ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2">
            <h3 className="text-sm sm:text-base font-bold text-gray-900">
              My Submitted Feedbacks
            </h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
              {filteredFeedbacks.length}
            </span>
          </div>
        </div>

        {filteredFeedbacks.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={
              feedbacks.length === 0
                ? "No feedback submitted yet"
                : "No matching feedback found"
            }
            subtitle={
              feedbacks.length === 0
                ? "Select a slot at the end of your lecture and share feedback for your teacher."
                : "Try clearing the search query or slot filter."
            }
            actionText={feedbacks.length === 0 ? "Give Feedback" : "Reset Filters"}
            onAction={feedbacks.length === 0 ? () => openModalForSlot("") : resetFilters}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {filteredFeedbacks.map((item) => {
              const teacherObj = typeof item.teacherId === "object" && item.teacherId ? item.teacherId : {};
              const displayName = teacherObj.name || item.teacherName || "Teacher";
              const displayDept =
                teacherObj.departmentId?.name ||
                teacherObj.department ||
                item.teacherDepartment ||
                "";
              const cat = getFacultyCategory({
                name: displayName,
                role: teacherObj.role || item.teacherRole,
                position: teacherObj.position || item.teacherPosition,
                departmentId: teacherObj.departmentId,
              });
              const isToday = item.feedbackDate === todayDate;
              const ratingNum = Number(item.rating) || 5;

              return (
                <article
                  key={item._id}
                  className="bg-white border border-gray-200/80 rounded-2xl p-4 sm:p-5 shadow-xs hover:border-orange-300 transition-all flex flex-col justify-between gap-3.5"
                >
                  {/* Top: Teacher ("Kisko") + Rating */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {teacherObj.profileImage ? (
                        <img
                          src={teacherObj.profileImage}
                          alt={displayName}
                          className="w-11 h-11 rounded-2xl object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-2xs">
                          {getInitials(displayName)}
                        </div>
                      )}

                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block">
                          Feedback For
                        </span>
                        <h4 className="text-sm font-bold text-gray-900 truncate">
                          {displayName}
                        </h4>
                        <div className="flex items-center gap-1.5 flex-wrap mt-1">
                          <span
                            className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${cat.color}`}
                          >
                            {cat.badgeLabel}
                          </span>
                          {displayDept && (
                            <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                              {displayDept}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Star Rating Pill */}
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/80 shrink-0">
                      <Star size={13} className="fill-amber-400 text-amber-500" />
                      <span className="text-xs font-black text-amber-800">
                        {ratingNum}/5
                      </span>
                    </div>
                  </div>

                  {/* Middle: Feedback Message ("Kya feedback diya") */}
                  <div className="p-3 rounded-xl bg-gray-50/90 border border-gray-100 space-y-1.5">
                    {item.subject && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-orange-50 border border-orange-200/70 px-2 py-0.5 rounded-md">
                        <BookOpen size={10} />
                        <span>{item.subject}</span>
                      </div>
                    )}
                    <p className="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                      {item.feedback}
                    </p>
                  </div>

                  {/* Bottom: Slot & Timestamp */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 text-[11px] text-gray-500 flex-wrap">
                    <div className="inline-flex items-center gap-1.5 font-semibold text-orange-700 bg-orange-50/80 border border-orange-100 px-2.5 py-1 rounded-lg">
                      <Clock size={12} className="text-orange-500" />
                      <span>
                        {item.slotTitle}
                        {item.slotTime ? ` · ${item.slotTime}` : ""}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1 font-medium text-gray-400">
                      <Calendar size={12} />
                      <span>
                        {isToday ? "Today" : formatDateLabel(item.feedbackDate)}
                        {item.createdAt ? ` · ${formatSubmittedTime(item.createdAt)}` : ""}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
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
