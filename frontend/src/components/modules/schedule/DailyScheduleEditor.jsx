import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Eye,
  Edit3,
  Save,
  RotateCcw,
  Sparkles,
  Coffee,
  Link2,
  Unlink,
  Layers,
  Copy,
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import scheduleService from "../../../services/scheduleService";
import ScheduleTemplateView from "./ScheduleTemplateView";
import Loader from "../../shared/loader/Loader";
import Header from "../../shared/sidebar/Header";

// Helper to format Date object into YYYY-MM-DD for <input type="date" />
const toInputDate = (date) => {
  const d = new Date(date);
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

// Helper to format Date into DD-MM-YYYY
const toDisplayDate = (date) => {
  const d = new Date(date);
  const day = `${d.getDate()}`.padStart(2, "0");
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  return `${day}-${month}-${d.getFullYear()}`;
};

// Helper to get Day of week
const getDayName = (date) => {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return days[new Date(date).getDay()];
};

// Helper to get Month Year
const getMonthYear = (date) => {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const d = new Date(date);
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
};

const DEFAULT_SLOTS_CONFIG = [
  { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
  { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
  { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
  { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
  { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
];

const PRESET_CONFIGS = [
  {
    id: "standard",
    name: "3 Slots (Standard)",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
      { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
      { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
      { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
      { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
    ],
  },
  {
    id: "extended",
    name: "3 Slots (Extended)",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:40 AM" },
      { id: "break_1", type: "break", title: "Lunch Break", time: "11:40 AM to 12:20 PM" },
      { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:20 PM to 02:00 PM" },
      { id: "break_2", type: "break", title: "Tea break", time: "2:00 PM to 2:15 PM" },
      { id: "slot_3", type: "lecture", title: "Slot 3", time: "02:15 PM to 04:00 PM" },
    ],
  },
  {
    id: "four_slots",
    name: "4 Slots + Lunch",
    slotsConfig: [
      { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:15 AM" },
      { id: "slot_2", type: "lecture", title: "Slot 2", time: "11:15 AM to 12:30 PM" },
      { id: "break_1", type: "break", title: "Lunch Break", time: "12:30 PM to 01:15 PM" },
      { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:15 PM to 02:30 PM" },
      { id: "slot_4", type: "lecture", title: "Slot 4", time: "02:30 PM to 03:45 PM" },
    ],
  },
];

const DEFAULT_FACULTY_SUGGESTIONS = [
  "Saheer Sir",
  "Tanushree Ma'am",
  "Shivalika Ma'am",
  "Anees Sir",
  "Himanshu Sir",
  "Anirudh Sir",
  "Yogendra Sir",
  "Sanjana Ma'am",
  "Archit Modi",
  "Asif Khan",
  "Dheeraj Hariyale",
  "Dinshaw Rathore",
];

const DEFAULT_COMMON_ROOMS = [
  "ITEG Lab 1",
  "F01",
  "F02",
  "F03",
  "F04",
  "F05",
  "English Lab",
  "Lab 2",
  "Seminar Hall",
  "Auditorium",
];

const DEFAULT_COMMON_GROUPS = [
  "ITEG 1A (1st-Year)",
  "FTP",
  "ITEG 1C - 2B",
  "ITEG 1B",
  "ITEG 2A",
  "UIUX",
  "Final Year",
];

const DEFAULT_SUBJECT_SUGGESTIONS = [
  "Tuple",
  "DSA",
  "Types of Tags",
  "Apti. & Reasoning",
  "Number System",
  "Doubt Solving",
  "LinkedIn Check",
  "Task Checking",
  "Practice",
  "English Communication",
  "UIUX",
  "Activity Lecture",
];

const INITIAL_ROW = {
  sNo: 1,
  className: "",
  groupName: "",
  strength: 0,
  slots: {
    slot_1: { rawText: "" },
    slot_2: { rawText: "" },
    slot_3: { rawText: "" },
  },
};

const DailyScheduleEditor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("editor"); // "editor" | "preview"

  // Preset options and autocomplete data
  const [commonRooms, setCommonRooms] = useState(DEFAULT_COMMON_ROOMS);
  const [commonGroups, setCommonGroups] = useState(DEFAULT_COMMON_GROUPS);
  const [facultyList, setFacultyList] = useState(DEFAULT_FACULTY_SUGGESTIONS);

  // UI view toggles
  const [showTitleSettings, setShowTitleSettings] = useState(false);
  const [showSlotsRibbon, setShowSlotsRibbon] = useState(true);
  const [isCopyingYesterday, setIsCopyingYesterday] = useState(false);
  const [activeCell, setActiveCell] = useState(null); // { rowIdx, slotId }

  // Form State
  const today = new Date();
  const [dateInput, setDateInput] = useState(toInputDate(today));
  const [formattedDate, setFormattedDate] = useState(toDisplayDate(today));
  const [dayName, setDayName] = useState(getDayName(today));
  const [monthYear, setMonthYear] = useState(getMonthYear(today));
  const [dayNumber, setDayNumber] = useState("Day 68");

  const [title, setTitle] = useState(
    "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR"
  );
  const [department, setDepartment] = useState("ITEG");
  const [status, setStatus] = useState("published");

  // Dynamic Slots & Breaks State
  const [slotsConfig, setSlotsConfig] = useState(DEFAULT_SLOTS_CONFIG);

  // Rows State
  const [rows, setRows] = useState([
    {
      sNo: 1,
      className: "ITEG Lab 1",
      groupName: "ITEG 1A (1st-Year)",
      strength: 74,
      slots: {
        slot_1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
        slot_2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
        slot_3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
      },
    },
    {
      sNo: 2,
      className: "F01",
      groupName: "FTP",
      strength: 20,
      slots: {
        slot_1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
        slot_2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
        slot_3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
      },
    },
    {
      sNo: 3,
      className: "F02",
      groupName: "ITEG 1C - 2B",
      strength: 40,
      slots: {
        slot_1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
        slot_2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
        slot_3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
      },
    },
    {
      sNo: 4,
      className: "F03",
      groupName: "ITEG 1A (1st-Year)",
      strength: 50,
      slots: {
        slot_1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
        slot_2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
        slot_3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
      },
    },
    {
      sNo: 5,
      className: "F04",
      groupName: "ITEG 1B",
      strength: 43,
      slots: {
        slot_1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
        slot_2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
        slot_3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
      },
    },
    {
      sNo: 6,
      className: "F05",
      groupName: "ITEG 2A",
      strength: 50,
      slots: {
        slot_1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
        slot_2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
        slot_3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
      },
    },
    {
      sNo: 7,
      className: "English Lab",
      groupName: "UIUX",
      strength: 20,
      slots: {
        slot_1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
        slot_2: { subject: "Practice", faculty: "", rawText: "Practice" },
        slot_3: { subject: "Practice", faculty: "", rawText: "Practice" },
      },
    },
  ]);

  // Load defaults and existing schedule if editing
  useEffect(() => {
    const initData = async () => {
      try {
        setIsLoading(true);

        const templateRes = await scheduleService.getDefaultTemplate().catch(() => ({}));
        if (Array.isArray(templateRes?.commonRooms) && templateRes.commonRooms.length > 0) {
          setCommonRooms([...new Set([...templateRes.commonRooms, ...DEFAULT_COMMON_ROOMS])]);
        }
        if (Array.isArray(templateRes?.commonGroups) && templateRes.commonGroups.length > 0) {
          setCommonGroups([...new Set([...templateRes.commonGroups, ...DEFAULT_COMMON_GROUPS])]);
        }

        const facultyRes = await scheduleService.getFacultyList().catch(() => ({}));
        if (Array.isArray(facultyRes?.data) && facultyRes.data.length > 0) {
          const names = facultyRes.data.map((f) => f.name).filter(Boolean);
          setFacultyList([...new Set([...names, ...DEFAULT_FACULTY_SUGGESTIONS])]);
        }

        // If editing existing schedule
        if (isEditMode) {
          const scheduleRes = await scheduleService.getScheduleById(id);
          const s = scheduleRes?.data;
          if (s) {
            setTitle(s.title || "");
            setDepartment(s.department || "ITEG");
            setFormattedDate(s.formattedDate || "");
            setDayName(s.dayName || "");
            setDayNumber(s.dayNumber || "");
            setMonthYear(s.monthYear || "");
            setStatus(s.status || "published");

            if (s.scheduleDate) {
              setDateInput(toInputDate(s.scheduleDate));
            }

            // Load or synthesize slotsConfig
            if (Array.isArray(s.slotsConfig) && s.slotsConfig.length > 0) {
              setSlotsConfig(s.slotsConfig);
            } else {
              setSlotsConfig([
                { id: "slot_1", type: "lecture", title: "Slot 1", time: s.slot1Time || "10:00 AM to 11:20 AM" },
                { id: "break_1", type: "break", title: s.break1Label || "Lunch Break", time: s.break1Time || "11:20 AM to 12:00 PM" },
                { id: "slot_2", type: "lecture", title: "Slot 2", time: s.slot2Time || "12:00 PM to 01:30 PM" },
                { id: "break_2", type: "break", title: s.break2Label || "Tea break", time: s.break2Time || "1:30 PM to 1:50 PM" },
                { id: "slot_3", type: "lecture", title: "Slot 3", time: s.slot3Time || "01:50 PM to 03:30 PM" },
              ]);
            }

            if (Array.isArray(s.rows) && s.rows.length > 0) {
              const normalizedRows = s.rows.map((r) => ({
                ...r,
                slots: {
                  slot_1: r.slot1 || { rawText: "" },
                  slot_2: r.slot2 || { rawText: "" },
                  slot_3: r.slot3 || { rawText: "" },
                  ...(r.slots || {}),
                },
              }));
              setRows(normalizedRows);
            }
          }
        }
      } catch (err) {
        console.error("Init schedule editor error:", err);
        toast.error("Failed to load schedule data");
      } finally {
        setIsLoading(false);
      }
    };

    initData();
  }, [id, isEditMode]);

  // Handle Date input change
  const handleDateChange = (e) => {
    const val = e.target.value;
    setDateInput(val);
    if (val) {
      const d = new Date(val);
      setFormattedDate(toDisplayDate(d));
      setDayName(getDayName(d));
      setMonthYear(getMonthYear(d));
    }
  };

  // Slot & Break Management Handlers
  const handleAddSlot = (type = "lecture") => {
    const isLecture = type === "lecture";
    const lectureCount = slotsConfig.filter((s) => s.type === "lecture").length;
    const breakCount = slotsConfig.filter((s) => s.type === "break").length;

    const newId = isLecture ? `slot_${Date.now()}` : `break_${Date.now()}`;
    const newTitle = isLecture ? `Slot ${lectureCount + 1}` : (breakCount === 0 ? "Lunch Break" : "Tea break");
    const newTime = isLecture ? "03:30 PM to 04:30 PM" : "01:30 PM to 01:50 PM";

    const newSlot = {
      id: newId,
      type,
      title: newTitle,
      time: newTime,
    };

    setSlotsConfig((prev) => [...prev, newSlot]);

    // Initialize slot in existing rows
    if (isLecture) {
      setRows((prev) =>
        prev.map((r) => ({
          ...r,
          slots: {
            ...(r.slots || {}),
            [newId]: { rawText: "" },
          },
        }))
      );
    }

    toast.success(`Added ${isLecture ? `Lecture Slot (${newTitle})` : `Break Period (${newTitle})`}!`);
  };

  const handleDeleteSlot = (slotId) => {
    const slotToDelete = slotsConfig.find((s) => s.id === slotId);
    if (!slotToDelete) return;

    if (slotToDelete.type === "lecture" && slotsConfig.filter((s) => s.type === "lecture").length <= 1) {
      toast.warning("Schedule must have at least one lecture slot.");
      return;
    }

    setSlotsConfig((prev) => prev.filter((s) => s.id !== slotId));

    // Clean up from rows
    setRows((prev) =>
      prev.map((r) => {
        const nextSlots = { ...(r.slots || {}) };
        delete nextSlots[slotId];
        return {
          ...r,
          slots: nextSlots,
        };
      })
    );

    toast.info(`Removed ${slotToDelete.title || "slot"}`);
  };

  const handleMoveSlot = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= slotsConfig.length) return;

    setSlotsConfig((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIndex];
      copy[targetIndex] = temp;
      return copy;
    });
  };

  const handleUpdateSlot = (index, field, value) => {
    setSlotsConfig((prev) => {
      const copy = [...prev];
      copy[index] = {
        ...copy[index],
        [field]: value,
      };
      return copy;
    });
  };

  // Toggle Full Slot Merge across all rows (e.g. Activity Lecture / Common Session)
  const handleToggleMergeSlot = (slotIndex) => {
    const slot = slotsConfig[slotIndex];
    if (!slot) return;
    const willMerge = !slot.isMerged;

    setSlotsConfig((prev) => {
      const copy = [...prev];
      copy[slotIndex] = {
        ...copy[slotIndex],
        isMerged: willMerge,
        mergedText: willMerge
          ? copy[slotIndex].mergedText || `${slot.title} - Activity Lecture`
          : copy[slotIndex].mergedText,
      };
      return copy;
    });

    if (willMerge) {
      toast.success(`Merged all rows for ${slot.title} (Activity / Common Lecture)!`);
    } else {
      toast.info(`Unmerged ${slot.title} into individual class rows.`);
    }
  };

  // Merge individual row cell downwards
  const handleMergeRowDown = (rowIdx, slotId) => {
    if (rowIdx >= rows.length - 1) {
      toast.warning("Cannot merge the bottom-most row downwards.");
      return;
    }

    setRows((prev) => {
      const copy = [...prev];
      const targetRow = { ...copy[rowIdx] };
      const currentSlots = { ...(targetRow.slots || {}) };
      const currentSlotData = currentSlots[slotId] || {};
      const nextSpan = Math.min((Number(currentSlotData.rowSpan) || 1) + 1, rows.length - rowIdx);

      currentSlots[slotId] = {
        ...currentSlotData,
        rowSpan: nextSpan,
      };

      targetRow.slots = currentSlots;
      copy[rowIdx] = targetRow;
      return copy;
    });

    toast.success("Merged cell with row below!");
  };

  // Reset row cell span to 1
  const handleUnmergeRow = (rowIdx, slotId) => {
    setRows((prev) => {
      const copy = [...prev];
      const targetRow = { ...copy[rowIdx] };
      const currentSlots = { ...(targetRow.slots || {}) };
      const currentSlotData = currentSlots[slotId] || {};

      currentSlots[slotId] = {
        ...currentSlotData,
        rowSpan: 1,
      };

      targetRow.slots = currentSlots;
      copy[rowIdx] = targetRow;
      return copy;
    });

    toast.info("Unmerged row cell.");
  };

  // Pre-calculate vertical span information for each slot in editor table
  const slotSpanMaps = useMemo(() => {
    const map = {};
    slotsConfig.forEach((slot) => {
      const spanInfo = Array(rows.length)
        .fill(null)
        .map(() => ({ isRendered: true, rowSpan: 1 }));

      if (slot.type === "break" || slot.isMerged) {
        if (rows.length > 0) {
          spanInfo[0] = { isRendered: true, rowSpan: rows.length };
          for (let i = 1; i < rows.length; i++) {
            spanInfo[i] = { isRendered: false, rowSpan: 1 };
          }
        }
      } else {
        for (let i = 0; i < rows.length; i++) {
          if (!spanInfo[i].isRendered) continue;
          const r = rows[i];
          const slotObj =
            r.slots?.[slot.id] ||
            (slot.id === "slot_1"
              ? r.slot1
              : slot.id === "slot_2"
              ? r.slot2
              : slot.id === "slot_3"
              ? r.slot3
              : r[slot.id]);
          const span = Math.min(Number(slotObj?.rowSpan) || 1, rows.length - i);
          if (span > 1) {
            spanInfo[i].rowSpan = span;
            for (let j = 1; j < span; j++) {
              if (i + j < rows.length) {
                spanInfo[i + j].isRendered = false;
              }
            }
          }
        }
      }
      map[slot.id] = spanInfo;
    });
    return map;
  }, [slotsConfig, rows]);

  const handleApplyPreset = (preset) => {
    setSlotsConfig(preset.slotsConfig);

    // Ensure rows have keys for all slots in preset
    setRows((prev) =>
      prev.map((r) => {
        const nextSlots = { ...(r.slots || {}) };
        preset.slotsConfig.forEach((s) => {
          if (s.type === "lecture" && !nextSlots[s.id]) {
            nextSlots[s.id] = { rawText: "" };
          }
        });
        return { ...r, slots: nextSlots };
      })
    );

    toast.info(`Applied preset: ${preset.name}`);
  };

  // Row Manipulation Handlers
  const handleAddRow = () => {
    const emptySlots = {};
    slotsConfig.forEach((s) => {
      if (s.type === "lecture") {
        emptySlots[s.id] = { rawText: "" };
      }
    });

    setRows((prev) => [
      ...prev,
      {
        sNo: prev.length + 1,
        className: "",
        groupName: "",
        strength: 0,
        slots: emptySlots,
      },
    ]);
  };

  const handleDeleteRow = (index) => {
    if (rows.length <= 1) {
      toast.warning("Schedule must have at least one row.");
      return;
    }
    setRows((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      return updated.map((r, i) => ({ ...r, sNo: i + 1 }));
    });
  };

  const handleMoveRow = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= rows.length) return;

    setRows((prev) => {
      const updated = [...prev];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      return updated.map((r, i) => ({ ...r, sNo: i + 1 }));
    });
  };

  const handleCellChange = (index, field, value) => {
    setRows((prev) => {
      const clone = [...prev];
      clone[index] = {
        ...clone[index],
        [field]: value,
      };
      return clone;
    });
  };

  const handleSlotChange = (index, slotId, value) => {
    setRows((prev) => {
      const clone = [...prev];
      const currentSlots = clone[index].slots || {};
      const currentSlotData = currentSlots[slotId] || {};

      clone[index] = {
        ...clone[index],
        slots: {
          ...currentSlots,
          [slotId]: {
            ...currentSlotData,
            rawText: value,
          },
        },
      };
      return clone;
    });
  };

  // 1-Click Copy Previous / Yesterday's Schedule
  const handleCopyYesterday = async () => {
    try {
      setIsCopyingYesterday(true);
      const res = await scheduleService.getAllSchedules({ limit: 1 });
      const latest = res?.data?.[0];
      if (!latest || !Array.isArray(latest.rows) || latest.rows.length === 0) {
        toast.info("No previous schedule found to copy.");
        return;
      }

      if (Array.isArray(latest.slotsConfig) && latest.slotsConfig.length > 0) {
        setSlotsConfig(latest.slotsConfig);
      }

      const copiedRows = latest.rows.map((r, i) => ({
        sNo: i + 1,
        className: r.className || "",
        groupName: r.groupName || "",
        strength: r.strength || 0,
        slots: {
          slot_1: r.slot1 || { rawText: "" },
          slot_2: r.slot2 || { rawText: "" },
          slot_3: r.slot3 || { rawText: "" },
          ...(r.slots || {}),
        },
      }));

      setRows(copiedRows);
      toast.success(
        `Copied ${copiedRows.length} classes from previous schedule (${latest.formattedDate || "recent"})!`
      );
    } catch (err) {
      console.error("Copy yesterday schedule error:", err);
      toast.error("Failed to copy previous schedule");
    } finally {
      setIsCopyingYesterday(false);
    }
  };

  // Quick insert faculty into active cell
  const handleInsertFaculty = (facultyName) => {
    if (!activeCell) {
      toast.info(`Click on any lecture cell first, then click "${facultyName}" to assign.`, {
        autoClose: 2000,
      });
      return;
    }
    const { rowIdx, slotId } = activeCell;
    const currentVal = rows[rowIdx]?.slots?.[slotId]?.rawText || "";
    let newVal = "";
    if (!currentVal.trim()) {
      newVal = `Practice (${facultyName})`;
    } else if (currentVal.includes("(") && currentVal.includes(")")) {
      newVal = currentVal.replace(/\(.*?\)/, `(${facultyName})`);
    } else {
      newVal = `${currentVal.trim()} (${facultyName})`;
    }
    handleSlotChange(rowIdx, slotId, newVal);
  };

  // Spreadsheet-style keyboard navigation (Enter moves down or adds row)
  const handleCellKeyDown = (e, rowIdx, colField) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (rowIdx === rows.length - 1) {
        handleAddRow();
      }
      setTimeout(() => {
        const nextInput = document.querySelector(`[data-cell="${rowIdx + 1}-${colField}"]`);
        if (nextInput) nextInput.focus();
      }, 50);
    }
  };

  // Load sample template from image
  const handleLoadSample = () => {
    setSlotsConfig(DEFAULT_SLOTS_CONFIG);

    setRows([
      {
        sNo: 1,
        className: "ITEG Lab 1",
        groupName: "ITEG 1A (1st-Year)",
        strength: 74,
        slots: {
          slot_1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
          slot_2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
          slot_3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
        },
      },
      {
        sNo: 2,
        className: "F01",
        groupName: "FTP",
        strength: 20,
        slots: {
          slot_1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
          slot_2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
          slot_3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
        },
      },
      {
        sNo: 3,
        className: "F02",
        groupName: "ITEG 1C - 2B",
        strength: 40,
        slots: {
          slot_1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
          slot_2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
          slot_3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
        },
      },
      {
        sNo: 4,
        className: "F03",
        groupName: "ITEG 1A (1st-Year)",
        strength: 50,
        slots: {
          slot_1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
          slot_2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
          slot_3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
        },
      },
      {
        sNo: 5,
        className: "F04",
        groupName: "ITEG 1B",
        strength: 43,
        slots: {
          slot_1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
          slot_2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
          slot_3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
        },
      },
      {
        sNo: 6,
        className: "F05",
        groupName: "ITEG 2A",
        strength: 50,
        slots: {
          slot_1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
          slot_2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
          slot_3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
        },
      },
      {
        sNo: 7,
        className: "English Lab",
        groupName: "UIUX",
        strength: 20,
        slots: {
          slot_1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
          slot_2: { subject: "Practice", faculty: "", rawText: "Practice" },
          slot_3: { subject: "Practice", faculty: "", rawText: "Practice" },
        },
      },
    ]);
    toast.success("Loaded official schedule sample!");
  };

  // Clear Table
  const handleClearTable = () => {
    const emptySlots = {};
    slotsConfig.forEach((s) => {
      if (s.type === "lecture") {
        emptySlots[s.id] = { rawText: "" };
      }
    });

    setRows([
      {
        sNo: 1,
        className: "",
        groupName: "",
        strength: 0,
        slots: emptySlots,
      },
    ]);
    toast.info("Cleared schedule rows");
  };

  // Total student strength
  const totalStrength = rows.reduce(
    (sum, r) => sum + (Number(r.strength) || 0),
    0
  );

  // Sync legacy fields and payload structure for saving
  const currentScheduleData = {
    title,
    scheduleDate: dateInput,
    formattedDate,
    dayName,
    dayNumber,
    monthYear,
    department,
    status,
    slotsConfig,
    slot1Time: slotsConfig.find((s) => s.id === "slot_1" || s.title?.includes("Slot 1"))?.time || "10:00 AM to 11:20 AM",
    break1Time: slotsConfig.find((s) => s.type === "break")?.time || "11:20 AM to 12:00 PM",
    break1Label: slotsConfig.find((s) => s.type === "break")?.title || "Lunch Break",
    slot2Time: slotsConfig.find((s) => s.id === "slot_2" || s.title?.includes("Slot 2"))?.time || "12:00 PM to 01:30 PM",
    break2Time: slotsConfig.filter((s) => s.type === "break")[1]?.time || "1:30 PM to 1:50 PM",
    break2Label: slotsConfig.filter((s) => s.type === "break")[1]?.title || "Tea break",
    slot3Time: slotsConfig.find((s) => s.id === "slot_3" || s.title?.includes("Slot 3"))?.time || "01:50 PM to 03:30 PM",
    rows: rows.map((r) => {
      const lectureSlots = slotsConfig.filter((s) => s.type === "lecture");
      const nextSlots = { ...(r.slots || {}) };
      slotsConfig.forEach((s) => {
        if (s.isMerged && s.mergedText && (!nextSlots[s.id] || !nextSlots[s.id].rawText)) {
          nextSlots[s.id] = { ...(nextSlots[s.id] || {}), rawText: s.mergedText };
        }
      });
      return {
        ...r,
        slots: nextSlots,
        slot1: nextSlots?.slot_1 || nextSlots?.[lectureSlots[0]?.id] || r.slot1 || { rawText: "" },
        slot2: nextSlots?.slot_2 || nextSlots?.[lectureSlots[1]?.id] || r.slot2 || { rawText: "" },
        slot3: nextSlots?.slot_3 || nextSlots?.[lectureSlots[2]?.id] || r.slot3 || { rawText: "" },
      };
    }),
    totalStrength,
  };

  // Save Schedule Handler
  const handleSave = async (publishStatus = "published") => {
    if (!dateInput || !formattedDate) {
      toast.error("Please select a valid schedule date");
      return;
    }

    if (!rows || rows.length === 0) {
      toast.error("Please add at least one row to the schedule");
      return;
    }

    try {
      setIsSaving(true);

      const payload = {
        ...currentScheduleData,
        status: publishStatus,
      };

      if (isEditMode) {
        await scheduleService.updateSchedule(id, payload);
        toast.success("Schedule updated successfully!");
      } else {
        await scheduleService.createSchedule(payload);
        toast.success("Daily schedule created successfully!");
      }

      navigate("/daily-schedule");
    } catch (error) {
      console.error("Save schedule error:", error);
      toast.error(error?.response?.data?.message || "Failed to save schedule");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader />
      </div>
    );
  }

  return (
    <>
      {/* ── WEBSITE STANDARD HEADER COMPONENT ── */}
      <Header
        title={isEditMode ? "Edit Daily Schedule" : "Create Daily Schedule"}
        subtitle="Configure daily schedule details, lecture timings, and class assignments"
        badge={formattedDate ? `${formattedDate} (${dayName})` : "New Schedule"}
        showBack={true}
        onBackClick={() => navigate("/daily-schedule")}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {/* Segmented View Switcher: Editor / Visual Preview */}
          <div className="flex items-center bg-gray-100 p-0.5 rounded-lg border border-gray-200">
            <button
              type="button"
              onClick={() => setActiveTab("editor")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "editor"
                  ? "bg-white text-orange-600 shadow-2xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Edit3 size={13} />
              <span>Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                activeTab === "preview"
                  ? "bg-white text-orange-600 shadow-2xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Eye size={13} />
              <span>Preview</span>
            </button>
          </div>

          {/* Action buttons */}
          <button
            type="button"
            onClick={() => handleSave("draft")}
            disabled={isSaving}
            className="h-8 px-3 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-medium text-xs flex items-center gap-1 transition active:scale-95 cursor-pointer shadow-2xs disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            onClick={() => handleSave("published")}
            disabled={isSaving}
            className="h-8 px-3.5 rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-2xs disabled:opacity-50"
          >
            <Save size={14} />
            <span>{isSaving ? "Saving..." : isEditMode ? "Update" : "Publish"}</span>
          </button>
        </div>
      </Header>

      {/* ── MAIN CONTENT CONTAINER WITH STANDARD PORTAL THEME ── */}
      <div className="p-3 sm:p-4 lg:p-5 w-full min-h-screen bg-gray-50/50 space-y-3.5">
        {/* Main View: Either Editor or Preview */}
        {activeTab === "preview" ? (
          <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-2xs overflow-x-auto">
            <ScheduleTemplateView
              schedule={currentScheduleData}
              onEdit={() => setActiveTab("editor")}
            />
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* ── 1. HIGH-DENSITY COMPACT CONTROL STRIP (Saves 60% Vertical Space) ── */}
            <div className="bg-white rounded-xl border border-gray-200 p-2.5 sm:p-3 shadow-2xs space-y-2.5">
              {/* Row 1: Essential Controls (Date, Day, Dept) + Quick Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Left: Compact Inputs */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Date Picker with Auto Day Badge */}
                  <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg p-1">
                    <Calendar size={14} className="text-orange-500 ml-1 shrink-0" />
                    <input
                      type="date"
                      value={dateInput}
                      onChange={handleDateChange}
                      className="h-7 px-1.5 text-xs font-bold text-gray-800 bg-transparent border-0 outline-none cursor-pointer"
                      title="Select Schedule Date"
                    />
                    <span className="hidden sm:inline-block px-2 py-0.5 text-[11px] font-bold text-orange-700 bg-orange-100/80 rounded-md">
                      {dayName}, {formattedDate}
                    </span>
                  </div>

                  {/* Academic Day */}
                  <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 h-9">
                    <span className="text-[11px] font-semibold text-gray-500">Day:</span>
                    <input
                      type="text"
                      placeholder="e.g. Day 68"
                      value={dayNumber}
                      onChange={(e) => setDayNumber(e.target.value)}
                      className="w-20 text-xs font-bold text-gray-800 bg-transparent border-0 outline-none"
                    />
                  </div>

                  {/* Department */}
                  <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 h-9">
                    <span className="text-[11px] font-semibold text-gray-500">Dept:</span>
                    <input
                      type="text"
                      placeholder="ITEG"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-16 text-xs font-bold text-gray-800 bg-transparent border-0 outline-none"
                    />
                  </div>

                  {/* Banner Title Settings Toggle */}
                  <button
                    type="button"
                    onClick={() => setShowTitleSettings(!showTitleSettings)}
                    className={`h-9 px-2.5 text-[11px] font-semibold rounded-lg border transition flex items-center gap-1 cursor-pointer ${
                      showTitleSettings
                        ? "bg-orange-50 border-orange-300 text-orange-700"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    }`}
                    title="Edit Institute Title / Subtitle on Timetable Header"
                  >
                    <SlidersHorizontal size={12} />
                    <span>Banner Title</span>
                  </button>
                </div>

                {/* Right: Quick Action Tools */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {/* Copy Yesterday / Previous Day Schedule (1-Click Fast Fill) */}
                  <button
                    type="button"
                    onClick={handleCopyYesterday}
                    disabled={isCopyingYesterday}
                    className="h-9 px-3 text-[11px] font-bold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer flex items-center gap-1.5 active:scale-95 disabled:opacity-50"
                    title="Copy classes and subjects from yesterday's schedule"
                  >
                    <Copy size={13} />
                    <span>{isCopyingYesterday ? "Copying..." : "Copy Yesterday"}</span>
                  </button>

                  {/* Load Sample */}
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="h-9 px-2.5 text-[11px] font-semibold rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer flex items-center gap-1 active:scale-95"
                    title="Load official SSISM schedule sample"
                  >
                    <Sparkles size={12} />
                    <span>Load Sample</span>
                  </button>

                  {/* Clear Table */}
                  <button
                    type="button"
                    onClick={handleClearTable}
                    className="h-9 px-2 text-[11px] font-medium rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 transition cursor-pointer flex items-center gap-1"
                    title="Clear all rows"
                  >
                    <RotateCcw size={12} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Banner Title Settings */}
              {showTitleSettings && (
                <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[280px]">
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-0.5">
                      Institute Title (Shown on top of timetable poster)
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTitleSettings(false)}
                    className="mt-4 px-2 py-1 text-[11px] text-gray-500 hover:text-gray-800 font-semibold"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* Row 2: SLEEK TIMINGS & PRESETS RIBBON */}
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {/* Presets & Add buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-gray-400 font-bold uppercase mr-0.5 flex items-center gap-1">
                      <Clock size={11} className="text-orange-500" /> Presets:
                    </span>
                    {PRESET_CONFIGS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleApplyPreset(p)}
                        className="px-2 py-1 rounded-md bg-gray-100/80 hover:bg-orange-50 hover:text-orange-600 text-gray-700 font-semibold border border-gray-200 transition text-[10.5px] cursor-pointer"
                      >
                        {p.name}
                      </button>
                    ))}

                    <div className="h-3.5 w-px bg-gray-200 mx-1 hidden sm:block" />

                    <button
                      type="button"
                      onClick={() => handleAddSlot("lecture")}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer active:scale-95"
                    >
                      <Plus size={11} />
                      <span>Add Lecture</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddSlot("break")}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer active:scale-95"
                    >
                      <Coffee size={11} />
                      <span>Add Break</span>
                    </button>
                  </div>

                  {/* Ribbon Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setShowSlotsRibbon(!showSlotsRibbon)}
                    className="text-[11px] text-gray-500 hover:text-gray-800 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>{slotsConfig.length} Periods Configured</span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-200 ${showSlotsRibbon ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>

                {/* Slots & Breaks Cards Grid (Collapsible Sleek Ribbon) */}
                {showSlotsRibbon && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2 pt-1">
                    {slotsConfig.map((slot, sIdx) => {
                      const isLecture = slot.type === "lecture";
                      return (
                        <div
                          key={slot.id}
                          className={`p-2 rounded-lg border text-xs transition relative space-y-1.5 ${
                            isLecture
                              ? "bg-orange-50/20 border-orange-200/80 hover:border-orange-300"
                              : "bg-amber-50/30 border-amber-200/80 hover:border-amber-300"
                          }`}
                        >
                          {/* Header: Badge & Reorder/Delete */}
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                isLecture
                                  ? "bg-orange-100 text-orange-700"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {isLecture ? "Lecture" : "Break"}
                            </span>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleMoveSlot(sIdx, -1)}
                                disabled={sIdx === 0}
                                className="w-4 h-4 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                                title="Move Left"
                              >
                                <ArrowLeft size={10} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveSlot(sIdx, 1)}
                                disabled={sIdx === slotsConfig.length - 1}
                                className="w-4 h-4 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                                title="Move Right"
                              >
                                <ArrowRight size={10} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSlot(slot.id)}
                                className="w-4 h-4 rounded text-rose-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition cursor-pointer"
                                title="Remove slot"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          </div>

                          {/* Title Input */}
                          <div>
                            <input
                              type="text"
                              value={slot.title}
                              onChange={(e) => handleUpdateSlot(sIdx, "title", e.target.value)}
                              placeholder={isLecture ? "e.g. Slot 1" : "e.g. Lunch Break"}
                              className="w-full h-6 px-1.5 text-[11px] font-bold bg-white border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-gray-800"
                              title="Slot / Break Name"
                            />
                          </div>

                          {/* Timing Input */}
                          <div>
                            <input
                              type="text"
                              value={slot.time}
                              onChange={(e) => handleUpdateSlot(sIdx, "time", e.target.value)}
                              placeholder="e.g. 10:00 AM to 11:20 AM"
                              className="w-full h-6 px-1.5 text-[10px] font-medium bg-white border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-gray-700"
                              title="Lecture or Break Timing"
                            />
                          </div>

                          {/* Merge All Rows / Activity Session Controls */}
                          {isLecture && (
                            <div className="pt-0.5 space-y-1">
                              <button
                                type="button"
                                onClick={() => handleToggleMergeSlot(sIdx)}
                                className={`w-full py-0.5 px-1.5 rounded text-[9.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                                  slot.isMerged
                                    ? "bg-purple-600 text-white border-purple-700 shadow-2xs"
                                    : "bg-white text-gray-700 border-gray-200 hover:bg-purple-50 hover:text-purple-700 hover:border-purple-300"
                                }`}
                                title={
                                  slot.isMerged
                                    ? "Click to unmerge all rows"
                                    : "Merge all rows for Activity Lecture or Common Event"
                                }
                              >
                                {slot.isMerged ? <Unlink size={10} /> : <Link2 size={10} />}
                                <span>{slot.isMerged ? "Merged (Activity)" : "Merge All Rows"}</span>
                              </button>

                              {slot.isMerged && (
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) => handleUpdateSlot(sIdx, "mergedText", e.target.value)}
                                  placeholder="e.g. Activity (Saheer Sir)"
                                  className="w-full h-6 px-1.5 text-[10px] font-bold bg-purple-50 border border-purple-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 text-purple-900 placeholder:text-purple-300"
                                  title="Common Activity or Event text across all rows"
                                />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* ── 2. QUICK FACULTY AUTOCOMPLETE BAR & TABLE TOOLBAR ── */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto py-1 px-2.5 text-xs bg-orange-50/50 rounded-lg border border-orange-100 shadow-2xs">
                <span className="text-[10px] font-bold text-orange-800 shrink-0 flex items-center gap-1">
                  <Sparkles size={11} className="text-orange-500" /> Quick Assign Faculty:
                </span>
                {facultyList.slice(0, 10).map((facultyName) => (
                  <button
                    key={facultyName}
                    type="button"
                    onClick={() => handleInsertFaculty(facultyName)}
                    className="shrink-0 px-2 py-0.5 text-[10.5px] font-semibold rounded-md bg-white hover:bg-orange-500 hover:text-white text-gray-700 border border-orange-200 shadow-2xs transition cursor-pointer active:scale-95"
                    title={`Click active slot cell, then click to assign (${facultyName})`}
                  >
                    + {facultyName}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-gray-500">
                <span className="text-[11px] font-medium text-gray-500">
                  Tip: Use <strong className="text-gray-700">Enter key</strong> to jump down rows. Faculty names in parentheses like <strong className="text-gray-700 font-semibold">(Saheer Sir)</strong> format automatically.
                </span>
                <span className="text-[11px] font-semibold text-gray-400">
                  {rows.length} Classes | {slotsConfig.filter((s) => s.type === "lecture").length} Lecture Slots | {totalStrength} Students
                </span>
              </div>
            </div>

            {/* ── 3. OPTIMIZED SPREADSHEET-STYLE TIMETABLE GRID ── */}
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 text-slate-700 font-bold border-b border-gray-200 text-center uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-2 w-10 border-r border-gray-200">#</th>
                    <th className="py-2.5 px-2.5 w-36 border-r border-gray-200">Classes / Lab</th>
                    <th className="py-2.5 px-2.5 w-44 border-r border-gray-200">Groups Name</th>
                    <th className="py-2.5 px-2 w-20 border-r border-gray-200">Strength</th>

                    {/* Dynamic Slot Headers */}
                    {slotsConfig.map((slot) => {
                      const isLecture = slot.type === "lecture";
                      return (
                        <th
                          key={slot.id}
                          className={`py-2 px-2 border-r border-gray-200 ${
                            isLecture
                              ? slot.isMerged
                                ? "min-w-[230px] bg-purple-50/70 text-purple-900"
                                : "min-w-[210px] text-slate-800"
                              : "w-14 min-w-[56px] max-w-[60px] bg-amber-50/80 text-amber-950"
                          }`}
                        >
                          {isLecture ? (
                            <div className="leading-tight">
                              <div className="flex items-center justify-center gap-1">
                                <span>{slot.title}</span>
                                {slot.isMerged && (
                                  <span className="px-1 py-0.2 bg-purple-200/80 text-purple-800 text-[8.5px] rounded font-bold uppercase tracking-wider">
                                    Merged
                                  </span>
                                )}
                              </div>
                              <span className="block text-[9px] font-medium text-gray-500 lowercase">
                                {slot.time}
                              </span>
                            </div>
                          ) : (
                            <div className="leading-tight flex flex-col items-center">
                              <span className="text-[9.5px] font-bold text-amber-900 uppercase tracking-tight">
                                {slot.title.split(" ")[0]}
                              </span>
                              <span className="text-[8px] text-amber-700 font-medium">
                                {slot.time.split(" to ")[0]}
                              </span>
                            </div>
                          )}
                        </th>
                      );
                    })}

                    <th className="py-2.5 px-2 w-20 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-200">
                  {rows.map((row, idx) => (
                    <tr
                      key={idx}
                      className={`hover:bg-orange-50/30 transition-colors group ${
                        idx % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                      }`}
                    >
                      {/* S.No. */}
                      <td className="py-2 px-2 text-center font-bold text-gray-500 border-r border-gray-200 bg-gray-50/50 text-[11px]">
                        {row.sNo || idx + 1}
                      </td>

                      {/* Classes / Classroom */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. ITEG Lab 1"
                          data-cell={`${idx}-className`}
                          list="rooms-list"
                          value={row.className || ""}
                          onChange={(e) => handleCellChange(idx, "className", e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(e, idx, "className")}
                          className="w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Groups Name */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. ITEG 1A"
                          data-cell={`${idx}-groupName`}
                          list="groups-list"
                          value={row.groupName || ""}
                          onChange={(e) => handleCellChange(idx, "groupName", e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(e, idx, "groupName")}
                          className="w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Strength */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="number"
                          placeholder="0"
                          data-cell={`${idx}-strength`}
                          value={row.strength || ""}
                          onChange={(e) =>
                            handleCellChange(idx, "strength", Number(e.target.value) || 0)
                          }
                          onKeyDown={(e) => handleCellKeyDown(e, idx, "strength")}
                          className="w-full h-9 px-1.5 text-xs font-bold text-center bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-900 transition-colors"
                        />
                      </td>

                      {/* Dynamic Slots Cells */}
                      {slotsConfig.map((slot) => {
                        const spanData = slotSpanMaps[slot.id]?.[idx] || { isRendered: true, rowSpan: 1 };
                        if (!spanData.isRendered) return null;

                        // 1. Break Period (Sleek vertical ribbon running down full table)
                        if (slot.type === "break") {
                          return (
                            <td
                              key={slot.id}
                              rowSpan={spanData.rowSpan}
                              className="w-14 min-w-[56px] max-w-[60px] p-0 border-r border-gray-200 bg-gradient-to-b from-amber-50/50 via-amber-100/40 to-amber-50/50 text-center align-middle select-none shadow-2xs"
                            >
                              <div className="flex flex-col items-center justify-center gap-2 py-4">
                                <div className="[writing-mode:vertical-lr] rotate-180 flex items-center gap-1.5 font-black text-[11px] text-amber-900 uppercase tracking-widest">
                                  <span>{slot.title}</span>
                                </div>
                                <span className="text-[8px] font-bold text-amber-800 bg-white/90 border border-amber-200 px-1 py-0.5 rounded shadow-2xs whitespace-nowrap">
                                  {slot.time.split(" to ")[0]}
                                </span>
                              </div>
                            </td>
                          );
                        }

                        // 2. Full Merged Lecture Slot (Activity Session across all classes)
                        if (slot.isMerged) {
                          return (
                            <td
                              key={slot.id}
                              rowSpan={spanData.rowSpan}
                              className="p-2 border-r border-gray-200 bg-purple-50/30 text-center align-middle"
                            >
                              <div className="flex flex-col items-center justify-center p-2 rounded-lg border-2 border-dashed border-purple-200 bg-white/95 shadow-2xs space-y-1.5 max-w-[280px] mx-auto">
                                <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-purple-700 uppercase bg-purple-100 px-2 py-0.5 rounded-full">
                                  <Sparkles size={11} /> Merged For All Classes
                                </span>
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    handleUpdateSlot(
                                      slotsConfig.findIndex((s) => s.id === slot.id),
                                      "mergedText",
                                      val
                                    );
                                  }}
                                  placeholder="e.g. Activity Lecture (Tanushree Ma'am)"
                                  className="w-full text-center font-bold text-xs text-purple-900 border border-purple-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-500 bg-purple-50/40"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleMergeSlot(
                                      slotsConfig.findIndex((s) => s.id === slot.id)
                                    )
                                  }
                                  className="text-[10px] text-purple-600 hover:text-purple-800 underline font-medium cursor-pointer"
                                >
                                  Unmerge into separate class cells
                                </button>
                              </div>
                            </td>
                          );
                        }

                        // 3. Lecture Slot Input (with custom rowSpan and autocomplete focus)
                        const slotValue =
                          row.slots?.[slot.id]?.rawText ||
                          (slot.id === "slot_1"
                            ? row.slot1?.rawText || ""
                            : slot.id === "slot_2"
                            ? row.slot2?.rawText || ""
                            : slot.id === "slot_3"
                            ? row.slot3?.rawText || ""
                            : "");

                        if (spanData.rowSpan > 1) {
                          return (
                            <td
                              key={slot.id}
                              rowSpan={spanData.rowSpan}
                              className="p-1 border-r border-gray-200 bg-purple-50/20 align-middle"
                            >
                              <div className="p-1.5 rounded-lg border border-purple-200 bg-white shadow-2xs space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[9px] font-bold text-purple-700 uppercase bg-purple-100 px-1.5 py-0.2 rounded">
                                    Merged ({spanData.rowSpan} Rows)
                                  </span>
                                  <div className="flex items-center gap-1">
                                    {idx + spanData.rowSpan < rows.length && (
                                      <button
                                        type="button"
                                        onClick={() => handleMergeRowDown(idx, slot.id)}
                                        className="text-[9px] font-bold text-purple-600 hover:text-purple-800 hover:underline cursor-pointer"
                                        title="Merge one more row below"
                                      >
                                        +1 Row
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleUnmergeRow(idx, slot.id)}
                                      className="text-[9px] font-bold text-rose-500 hover:text-rose-700 hover:underline cursor-pointer"
                                      title="Unmerge rows"
                                    >
                                      Unmerge
                                    </button>
                                  </div>
                                </div>
                                <input
                                  type="text"
                                  placeholder="e.g. Combined Practice (Saheer Sir)"
                                  data-cell={`${idx}-${slot.id}`}
                                  value={slotValue}
                                  onFocus={() => setActiveCell({ rowIdx: idx, slotId: slot.id })}
                                  onChange={(e) => handleSlotChange(idx, slot.id, e.target.value)}
                                  onKeyDown={(e) => handleCellKeyDown(e, idx, slot.id)}
                                  className="w-full text-xs font-semibold text-gray-800 border-0 outline-none focus:ring-1 focus:ring-purple-400 rounded px-1.5 py-1 bg-purple-50/30"
                                />
                              </div>
                            </td>
                          );
                        }

                        return (
                          <td key={slot.id} className="p-0 border-r border-gray-200 relative group/cell">
                            <input
                              type="text"
                              placeholder="e.g. Tuple (Saheer Sir)"
                              data-cell={`${idx}-${slot.id}`}
                              list="subjects-list"
                              value={slotValue}
                              onFocus={() => setActiveCell({ rowIdx: idx, slotId: slot.id })}
                              onChange={(e) => handleSlotChange(idx, slot.id, e.target.value)}
                              onKeyDown={(e) => handleCellKeyDown(e, idx, slot.id)}
                              className={`w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none transition-colors placeholder:text-gray-300 ${
                                activeCell?.rowIdx === idx && activeCell?.slotId === slot.id
                                  ? "bg-orange-50/60 ring-1 ring-inset ring-orange-500 text-gray-900"
                                  : "text-gray-800"
                              }`}
                            />
                            {idx < rows.length - 1 && (
                              <button
                                type="button"
                                onClick={() => handleMergeRowDown(idx, slot.id)}
                                className="absolute right-1 top-2 hidden group-hover/cell:flex items-center gap-0.5 px-1 py-0.5 text-[9px] font-semibold text-gray-500 bg-white/95 border border-gray-200 rounded shadow-2xs hover:text-purple-700 hover:border-purple-300 transition cursor-pointer"
                                title="Merge this cell with the row below"
                              >
                                <ArrowDown size={10} />
                                <span>Merge</span>
                              </button>
                            )}
                          </td>
                        );
                      })}

                      {/* Row Actions */}
                      <td className="py-1 px-1.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveRow(idx, -1)}
                            disabled={idx === 0}
                            className="w-6 h-6 rounded-md hover:bg-orange-50 text-gray-400 hover:text-orange-600 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveRow(idx, 1)}
                            disabled={idx === rows.length - 1}
                            className="w-6 h-6 rounded-md hover:bg-orange-50 text-gray-400 hover:text-orange-600 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(idx)}
                            className="w-6 h-6 rounded-md hover:bg-rose-100/70 text-gray-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                            title="Delete Row"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Datalists for instant autocomplete */}
              <datalist id="rooms-list">
                {commonRooms.map((r, i) => (
                  <option key={i} value={r} />
                ))}
              </datalist>

              <datalist id="groups-list">
                {commonGroups.map((g, i) => (
                  <option key={i} value={g} />
                ))}
              </datalist>

              <datalist id="subjects-list">
                {DEFAULT_SUBJECT_SUGGESTIONS.map((s, i) => (
                  <option key={i} value={s} />
                ))}
              </datalist>

              <datalist id="faculty-list">
                {facultyList.map((f, i) => (
                  <option key={i} value={f} />
                ))}
              </datalist>

              {/* Table Footer with Add Row Button & Stats */}
              <div className="flex items-center justify-between p-2.5 sm:p-3 bg-gray-50/80 border-t border-gray-200">
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-3 py-1.5 inline-flex items-center gap-1 transition shadow-2xs cursor-pointer active:scale-95"
                >
                  <Plus size={14} />
                  <span>Add Row</span>
                </button>

                <div className="flex items-center gap-3 text-xs font-semibold text-gray-600">
                  <span>
                    Total Classes: <strong className="text-gray-900 font-bold">{rows.length}</strong>
                  </span>
                  <span className="text-gray-300">|</span>
                  <span>
                    Lecture Slots:{" "}
                    <strong className="text-slate-800 font-bold">
                      {slotsConfig.filter((s) => s.type === "lecture").length}
                    </strong>
                  </span>
                  <span className="text-gray-300">|</span>
                  <span>
                    Total Students:{" "}
                    <strong className="text-orange-600 font-bold">{totalStrength}</strong>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default DailyScheduleEditor;
