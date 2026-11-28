import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  Edit3,
  Save,
  RotateCcw,
  Sparkles,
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

const INITIAL_ROW = {
  sNo: 1,
  className: "",
  groupName: "",
  strength: 0,
  slot1: { subject: "", faculty: "", rawText: "" },
  slot2: { subject: "", faculty: "", rawText: "" },
  slot3: { subject: "", faculty: "", rawText: "" },
};

const DailyScheduleEditor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("editor"); // "editor" | "preview"

  // Preset options and autocomplete data
  const [presetOptions, setPresetOptions] = useState([]);
  const [commonRooms, setCommonRooms] = useState([]);
  const [commonGroups, setCommonGroups] = useState([]);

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

  // Timings
  const [slot1Time, setSlot1Time] = useState("10:00 AM to 11:20 AM");
  const [break1Time, setBreak1Time] = useState("11:20 AM to 12:00 PM");
  const [break1Label, setBreak1Label] = useState("Lunch Break");
  const [slot2Time, setSlot2Time] = useState("12:00 PM to 01:30 PM");
  const [break2Time, setBreak2Time] = useState("1:30 PM to 1:50 PM");
  const [break2Label, setBreak2Label] = useState("Tea break");
  const [slot3Time, setSlot3Time] = useState("01:50 PM to 03:30 PM");

  // Rows State
  const [rows, setRows] = useState([
    {
      sNo: 1,
      className: "ITEG Lab 1",
      groupName: "ITEG 1A (1st-Year)",
      strength: 74,
      slot1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
      slot2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
      slot3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
    },
    {
      sNo: 2,
      className: "F01",
      groupName: "FTP",
      strength: 20,
      slot1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
      slot2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
      slot3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
    },
    {
      sNo: 3,
      className: "F02",
      groupName: "ITEG 1C - 2B",
      strength: 40,
      slot1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
      slot2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
      slot3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
    },
    {
      sNo: 4,
      className: "F03",
      groupName: "ITEG 1A (1st-Year)",
      strength: 50,
      slot1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
      slot2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
      slot3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
    },
    {
      sNo: 5,
      className: "F04",
      groupName: "ITEG 1B",
      strength: 43,
      slot1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
      slot2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
      slot3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
    },
    {
      sNo: 6,
      className: "F05",
      groupName: "ITEG 2A",
      strength: 50,
      slot1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
      slot2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
      slot3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
    },
    {
      sNo: 7,
      className: "English Lab",
      groupName: "UIUX",
      strength: 20,
      slot1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
      slot2: { subject: "Practice", faculty: "", rawText: "Practice" },
      slot3: { subject: "Practice", faculty: "", rawText: "Practice" },
    },
  ]);

  // Load defaults and existing schedule if editing
  useEffect(() => {
    const initData = async () => {
      try {
        setIsLoading(true);

        const templateRes = await scheduleService.getDefaultTemplate().catch(() => ({}));
        if (templateRes?.presets) setPresetOptions(templateRes.presets);
        if (templateRes?.commonRooms) setCommonRooms(templateRes.commonRooms);
        if (templateRes?.commonGroups) setCommonGroups(templateRes.commonGroups);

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

            setSlot1Time(s.slot1Time || "");
            setBreak1Time(s.break1Time || "");
            setBreak1Label(s.break1Label || "Lunch Break");
            setSlot2Time(s.slot2Time || "");
            setBreak2Time(s.break2Time || "");
            setBreak2Label(s.break2Label || "Tea break");
            setSlot3Time(s.slot3Time || "");

            if (Array.isArray(s.rows) && s.rows.length > 0) {
              setRows(s.rows);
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

  // Apply timing preset
  const applyPreset = (preset) => {
    setSlot1Time(preset.slot1Time);
    setBreak1Time(preset.break1Time);
    setBreak1Label(preset.break1Label);
    setSlot2Time(preset.slot2Time);
    setBreak2Time(preset.break2Time);
    setBreak2Label(preset.break2Label);
    setSlot3Time(preset.slot3Time);
    toast.info(`Applied timing preset: ${preset.name}`);
  };

  // Row Manipulation Handlers
  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        ...INITIAL_ROW,
        sNo: prev.length + 1,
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

  const handleSlotChange = (index, slotKey, value) => {
    setRows((prev) => {
      const clone = [...prev];
      const currentSlot = clone[index][slotKey] || {};

      clone[index] = {
        ...clone[index],
        [slotKey]: {
          ...currentSlot,
          rawText: value,
        },
      };
      return clone;
    });
  };

  // Load sample template from image
  const handleLoadSample = () => {
    setSlot1Time("10:00 AM to 11:20 AM");
    setBreak1Time("11:20 AM to 12:00 PM");
    setBreak1Label("Lunch Break");
    setSlot2Time("12:00 PM to 01:30 PM");
    setBreak2Time("1:30 PM to 1:50 PM");
    setBreak2Label("Tea break");
    setSlot3Time("01:50 PM to 03:30 PM");

    setRows([
      {
        sNo: 1,
        className: "ITEG Lab 1",
        groupName: "ITEG 1A (1st-Year)",
        strength: 74,
        slot1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
        slot2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
        slot3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
      },
      {
        sNo: 2,
        className: "F01",
        groupName: "FTP",
        strength: 20,
        slot1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
        slot2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
        slot3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
      },
      {
        sNo: 3,
        className: "F02",
        groupName: "ITEG 1C - 2B",
        strength: 40,
        slot1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
        slot2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
        slot3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
      },
      {
        sNo: 4,
        className: "F03",
        groupName: "ITEG 1A (1st-Year)",
        strength: 50,
        slot1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
        slot2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
        slot3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
      },
      {
        sNo: 5,
        className: "F04",
        groupName: "ITEG 1B",
        strength: 43,
        slot1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
        slot2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
        slot3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
      },
      {
        sNo: 6,
        className: "F05",
        groupName: "ITEG 2A",
        strength: 50,
        slot1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
        slot2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
        slot3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
      },
      {
        sNo: 7,
        className: "English Lab",
        groupName: "UIUX",
        strength: 20,
        slot1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
        slot2: { subject: "Practice", faculty: "", rawText: "Practice" },
        slot3: { subject: "Practice", faculty: "", rawText: "Practice" },
      },
    ]);
    toast.success("Loaded official schedule sample!");
  };

  // Clear Table
  const handleClearTable = () => {
    setRows([
      {
        sNo: 1,
        className: "",
        groupName: "",
        strength: 0,
        slot1: { rawText: "" },
        slot2: { rawText: "" },
        slot3: { rawText: "" },
      },
    ]);
    toast.info("Cleared schedule rows");
  };

  // Total student strength
  const totalStrength = rows.reduce(
    (sum, r) => sum + (Number(r.strength) || 0),
    0
  );

  // Payload structure for saving
  const currentScheduleData = {
    title,
    scheduleDate: dateInput,
    formattedDate,
    dayName,
    dayNumber,
    monthYear,
    department,
    status,
    slot1Time,
    break1Time,
    break1Label,
    slot2Time,
    break2Time,
    break2Label,
    slot3Time,
    rows,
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
          <div className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-2xs">
            <ScheduleTemplateView
              schedule={currentScheduleData}
              onEdit={() => setActiveTab("editor")}
            />
          </div>
        ) : (
          <div className="space-y-3">
            {/* ── 1. COMPACT SCHEDULE DETAILS & TIMINGS CARD ── */}
            <div className="bg-white rounded-xl border border-gray-200 p-3 sm:p-3.5 shadow-2xs space-y-3">
              {/* Card Header Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
                <div className="flex items-center gap-2">
                  <Calendar size={15} className="text-orange-500" />
                  <span className="text-xs font-bold text-gray-800">
                    Schedule Details & Timings
                  </span>
                </div>

                {/* Quick Presets & Sample Actions */}
                <div className="flex items-center gap-2 flex-wrap">
                  {presetOptions.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-gray-400 font-semibold uppercase">Timing:</span>
                      {presetOptions.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => applyPreset(p)}
                          className="px-2 py-0.5 rounded-md bg-gray-50 hover:bg-orange-50 hover:text-orange-600 text-gray-600 font-medium border border-gray-200 transition text-[11px] cursor-pointer"
                        >
                          {p.name.includes("Extended") ? "10:00 - 04:00" : "10:00 - 03:30"}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="h-3 w-px bg-gray-200 hidden sm:block" />

                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer active:scale-95"
                    title="Load the 7 sample classes from standard schedule"
                  >
                    <Sparkles size={12} />
                    <span>Load Sample</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearTable}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 transition cursor-pointer active:scale-95"
                  >
                    <RotateCcw size={12} />
                    <span>Clear Rows</span>
                  </button>
                </div>
              </div>

              {/* Row 1: Date & Metadata Inputs (Compact) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {/* 1. Date */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Date <span className="text-orange-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={dateInput}
                    onChange={handleDateChange}
                    className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition cursor-pointer"
                  />
                </div>

                {/* 2. Day of Week & Date */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Day & Date
                  </label>
                  <div className="h-8 px-2.5 flex items-center text-xs bg-gray-100/70 border border-gray-200 rounded-lg text-gray-700 font-semibold truncate">
                    {dayName}, {formattedDate}
                  </div>
                </div>

                {/* 3. Academic Day */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Academic Day
                  </label>
                  <input
                    type="text"
                    placeholder="Day 68"
                    value={dayNumber}
                    onChange={(e) => setDayNumber(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                  />
                </div>

                {/* 4. Month & Year */}
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Month & Year
                  </label>
                  <input
                    type="text"
                    value={monthYear}
                    onChange={(e) => setMonthYear(e.target.value)}
                    className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                  />
                </div>

                {/* 5. Department */}
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="ITEG"
                    className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                  />
                </div>
              </div>

              {/* Row 2: Institute Title */}
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  Institute Title (Shown on top banner of timetable)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                />
              </div>

              {/* Row 3: Timings Strip (5 Compact Columns) */}
              <div className="pt-1 border-t border-gray-100">
                <div className="text-[10px] font-bold text-gray-400 uppercase mb-1.5 flex items-center gap-1">
                  <Clock size={12} className="text-gray-400" />
                  <span>Timetable Slots & Breaks</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                  {/* Slot 1 */}
                  <div>
                    <span className="block text-[10px] font-semibold text-orange-600 mb-0.5">
                      Slot 1
                    </span>
                    <input
                      type="text"
                      value={slot1Time}
                      onChange={(e) => setSlot1Time(e.target.value)}
                      className="w-full h-7 px-2 text-xs font-medium border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                    />
                  </div>

                  {/* Lunch Break */}
                  <div>
                    <span className="block text-[10px] font-semibold text-amber-700 mb-0.5">
                      Lunch Break
                    </span>
                    <input
                      type="text"
                      value={break1Time}
                      onChange={(e) => setBreak1Time(e.target.value)}
                      className="w-full h-7 px-2 text-xs font-medium border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                    />
                  </div>

                  {/* Slot 2 */}
                  <div>
                    <span className="block text-[10px] font-semibold text-orange-600 mb-0.5">
                      Slot 2
                    </span>
                    <input
                      type="text"
                      value={slot2Time}
                      onChange={(e) => setSlot2Time(e.target.value)}
                      className="w-full h-7 px-2 text-xs font-medium border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                    />
                  </div>

                  {/* Tea Break */}
                  <div>
                    <span className="block text-[10px] font-semibold text-amber-700 mb-0.5">
                      Tea Break
                    </span>
                    <input
                      type="text"
                      value={break2Time}
                      onChange={(e) => setBreak2Time(e.target.value)}
                      className="w-full h-7 px-2 text-xs font-medium border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                    />
                  </div>

                  {/* Slot 3 */}
                  <div className="col-span-2 sm:col-span-1">
                    <span className="block text-[10px] font-semibold text-orange-600 mb-0.5">
                      Slot 3
                    </span>
                    <input
                      type="text"
                      value={slot3Time}
                      onChange={(e) => setSlot3Time(e.target.value)}
                      className="w-full h-7 px-2 text-xs font-medium border border-gray-200 rounded-md focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 hover:bg-white text-gray-800 transition"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ── 2. COMPACT TABLE TOOLBAR & FORMAT TIP (No bloated faculty chips) ── */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-gray-500">
              <span className="flex items-center gap-1.5 text-[11px]">
                <Sparkles size={13} className="text-orange-500 shrink-0" />
                <span>
                  Tip: Type subject with faculty in parentheses, e.g.{" "}
                  <strong className="text-gray-700 font-semibold">Tuple (Saheer Sir)</strong> — faculty names are automatically bolded!
                </span>
              </span>
              <span className="text-[11px] font-semibold text-gray-400">
                {rows.length} Classes | {totalStrength} Students
              </span>
            </div>

            {/* ── 3. SPREADSHEET-STYLE TIMETABLE GRID ── */}
            <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 text-slate-700 font-bold border-b border-gray-200 text-center uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-2 w-10 border-r border-gray-200">#</th>
                    <th className="py-2.5 px-2.5 w-36 border-r border-gray-200">Classes / Lab</th>
                    <th className="py-2.5 px-2.5 w-44 border-r border-gray-200">Groups Name</th>
                    <th className="py-2.5 px-2 w-20 border-r border-gray-200">Strength</th>
                    <th className="py-2.5 px-2.5 min-w-[200px] border-r border-gray-200">
                      Slot 1 ({slot1Time.split("to")[0]?.trim() || "Slot 1"})
                    </th>
                    <th className="py-2.5 px-2.5 min-w-[200px] border-r border-gray-200">
                      Slot 2 ({slot2Time.split("to")[0]?.trim() || "Slot 2"})
                    </th>
                    <th className="py-2.5 px-2.5 min-w-[200px] border-r border-gray-200">
                      Slot 3 ({slot3Time.split("to")[0]?.trim() || "Slot 3"})
                    </th>
                    <th className="py-2.5 px-2 w-16">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-200">
                  {rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-orange-50/20 transition-colors group">
                      {/* S.No. */}
                      <td className="py-2 px-2 text-center font-bold text-gray-500 border-r border-gray-200 bg-gray-50/40 text-[11px]">
                        {row.sNo || idx + 1}
                      </td>

                      {/* Classes / Classroom */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. ITEG Lab 1"
                          list="rooms-list"
                          value={row.className || ""}
                          onChange={(e) => handleCellChange(idx, "className", e.target.value)}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Groups Name */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. ITEG 1A"
                          list="groups-list"
                          value={row.groupName || ""}
                          onChange={(e) => handleCellChange(idx, "groupName", e.target.value)}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Strength */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="number"
                          placeholder="0"
                          value={row.strength || ""}
                          onChange={(e) =>
                            handleCellChange(idx, "strength", Number(e.target.value) || 0)
                          }
                          className="w-full h-9 px-1.5 text-xs font-bold text-center bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-900 transition-colors"
                        />
                      </td>

                      {/* Slot 1 */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. Tuple (Saheer Sir )"
                          value={row.slot1?.rawText || ""}
                          onChange={(e) => handleSlotChange(idx, "slot1", e.target.value)}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Slot 2 */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. Types of Tags (Tanushree Ma'am )"
                          value={row.slot2?.rawText || ""}
                          onChange={(e) => handleSlotChange(idx, "slot2", e.target.value)}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Slot 3 */}
                      <td className="p-0 border-r border-gray-200">
                        <input
                          type="text"
                          placeholder="e.g. Practice (Saheer Sir)"
                          value={row.slot3?.rawText || ""}
                          onChange={(e) => handleSlotChange(idx, "slot3", e.target.value)}
                          className="w-full h-9 px-2.5 text-xs font-medium bg-transparent border-0 outline-none focus:bg-orange-50/50 focus:ring-1 focus:ring-inset focus:ring-orange-500 text-gray-800 placeholder:text-gray-300 transition-colors"
                        />
                      </td>

                      {/* Row Actions */}
                      <td className="py-1 px-1.5 text-center">
                        <div className="flex items-center justify-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveRow(idx, -1)}
                            disabled={idx === 0}
                            className="w-5 h-5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveRow(idx, 1)}
                            disabled={idx === rows.length - 1}
                            className="w-5 h-5 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-700 disabled:opacity-20 flex items-center justify-center transition cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(idx)}
                            className="w-5 h-5 rounded hover:bg-rose-50 text-rose-400 hover:text-rose-600 flex items-center justify-center transition cursor-pointer"
                            title="Delete Row"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Datalists for autocomplete */}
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
