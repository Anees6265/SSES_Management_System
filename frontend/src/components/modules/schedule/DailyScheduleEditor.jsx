import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useParams, useSearchParams, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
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
  ChevronDown,
  SlidersHorizontal,
  Building2,
  X,
  AlertTriangle,
} from "lucide-react";
import scheduleService from "../../../services/scheduleService";
import { useGetAllDepartmentsQuery } from "../../../redux/api/authApi";
import ScheduleTemplateView from "./ScheduleTemplateView";
import ScheduleErrorModal, { buildScheduleErrorInfo } from "./ScheduleErrorModal";
import Loader from "../../shared/loader/Loader";
import Header from "../../shared/sidebar/Header";
import SecurityHelmet from "../../shared/SecurityHelmet";
import SelectDropdown from "../../shared/form-fields/SelectDropdown";
import {
  detectScheduleTemplateType,
  DEPARTMENT_META,
  DEPARTMENT_TEMPLATE_DEFAULTS,
  FACULTY_SUGGESTIONS_BY_DEPT,
  BTECH_COLUMN_THEMES,
  getCurrentStaffContext,
  findFacultySlotConflicts,
  buildClassGridSpanMap,
  buildSlotGridSpanMap,
} from "./scheduleTemplates";

const toInputDate = (date) => {
  const d = new Date(date);
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

const toDisplayDate = (date) => {
  const d = new Date(date);
  const day = `${d.getDate()}`.padStart(2, "0");
  const month = `${d.getMonth() + 1}`.padStart(2, "0");
  return `${day}-${month}-${d.getFullYear()}`;
};

const getDayName = (date) => {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return days[new Date(date).getDay()];
};

const getMonthYear = (date) => {
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const d = new Date(date);
  return `${months[d.getMonth()]} ${d.getFullYear()}`;
};

const cloneDeep = (obj) => JSON.parse(JSON.stringify(obj));

const DailyScheduleEditor = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isEditMode = Boolean(id);

  const authState = useSelector((state) => state.auth || {});
  const initialStaffCtx = useMemo(() => getCurrentStaffContext(authState, []), [authState]);
  const { data: departmentsRes, isLoading: isDeptsLoading } = useGetAllDepartmentsQuery(undefined, {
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

  const initialTemplateKey =
    !initialStaffCtx.isGlobalRole && DEPARTMENT_TEMPLATE_DEFAULTS[initialStaffCtx.templateType]
      ? initialStaffCtx.templateType
      : "ITEG";
  const initialTemplateDefaults =
    DEPARTMENT_TEMPLATE_DEFAULTS[initialTemplateKey] || DEPARTMENT_TEMPLATE_DEFAULTS.ITEG;

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("editor"); // "editor" | "preview"

  // Department & Template State
  const [departmentId, setDepartmentId] = useState(
    !initialStaffCtx.isGlobalRole ? initialStaffCtx.departmentId || "" : ""
  );
  const [department, setDepartment] = useState(
    !initialStaffCtx.isGlobalRole
      ? DEPARTMENT_META[initialTemplateKey]?.label || initialStaffCtx.departmentName || initialTemplateDefaults.department
      : "ITEG"
  );
  const [templateType, setTemplateType] = useState(initialTemplateKey);

  // Common Form State
  const today = new Date();
  const [dateInput, setDateInput] = useState(toInputDate(today));
  const [formattedDate, setFormattedDate] = useState(toDisplayDate(today));
  const [dayName, setDayName] = useState(getDayName(today));
  const [monthYear, setMonthYear] = useState(getMonthYear(today));
  const [dayNumber, setDayNumber] = useState(initialTemplateDefaults.dayNumber || "Day 68");
  const [title, setTitle] = useState(initialTemplateDefaults.title);
  const [subTitle, setSubTitle] = useState(initialTemplateDefaults.subTitle);
  const [academicSession, setAcademicSession] = useState(initialTemplateDefaults.academicSession || "2026-27");
  const [footerNotes, setFooterNotes] = useState(initialTemplateDefaults.footerNotes || "");
  const [status, setStatus] = useState("published");

  // Slots & Template-Specific Data
  const [slotsConfig, setSlotsConfig] = useState(cloneDeep(initialTemplateDefaults.slotsConfig || []));
  const [rows, setRows] = useState(cloneDeep(initialTemplateDefaults.rows || []));
  const [megColumns, setMegColumns] = useState(cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.MEG.megColumns));
  const [megCells, setMegCells] = useState(cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.MEG.megCells));
  const [btechColumns, setBtechColumns] = useState(cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.BTECH.btechColumns));
  const [btechCells, setBtechCells] = useState(cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.BTECH.btechCells));

  // Autocomplete & UI toggles
  const [commonRooms, setCommonRooms] = useState(initialTemplateDefaults.commonRooms || []);
  const [commonGroups, setCommonGroups] = useState(initialTemplateDefaults.commonGroups || []);
  const [commonSubjects, setCommonSubjects] = useState(initialTemplateDefaults.commonSubjects || []);
  const [facultyList, setFacultyList] = useState(
    FACULTY_SUGGESTIONS_BY_DEPT[initialTemplateKey] || FACULTY_SUGGESTIONS_BY_DEPT.ITEG
  );

  const [showTitleSettings, setShowTitleSettings] = useState(false);
  const [showSlotsRibbon, setShowSlotsRibbon] = useState(true);
  const [activeCell, setActiveCell] = useState(null); // { mode, rowIdx, slotId, colId }
  const [hasInitializedNew, setHasInitializedNew] = useState(false);
  const [errorPopup, setErrorPopup] = useState(null);

  // Load faculty list for a given department context
  const loadDeptMetaAndFaculty = useCallback(async (deptIdVal, deptNameVal, typeVal) => {
    const fallbackTmpl = DEPARTMENT_TEMPLATE_DEFAULTS[typeVal] || DEPARTMENT_TEMPLATE_DEFAULTS.ITEG;
    setCommonRooms(fallbackTmpl.commonRooms || []);
    setCommonGroups(fallbackTmpl.commonGroups || []);
    setCommonSubjects(fallbackTmpl.commonSubjects || []);

    const baseSuggestions = FACULTY_SUGGESTIONS_BY_DEPT[typeVal] || FACULTY_SUGGESTIONS_BY_DEPT.ITEG;
    try {
      const facultyRes = await scheduleService.getFacultyList({
        departmentId: deptIdVal || undefined,
        department: deptNameVal || undefined,
      });
      if (Array.isArray(facultyRes?.data) && facultyRes.data.length > 0) {
        const names = facultyRes.data.map((f) => f.name).filter(Boolean);
        setFacultyList([...new Set([...names, ...baseSuggestions])]);
      } else {
        setFacultyList(baseSuggestions);
      }
    } catch {
      setFacultyList(baseSuggestions);
    }
  }, []);

  // Apply official template defaults for a given templateType
  const applyTemplateDefaults = useCallback(
    (targetType, deptObj = null) => {
      const tmpl = DEPARTMENT_TEMPLATE_DEFAULTS[targetType] || DEPARTMENT_TEMPLATE_DEFAULTS.ITEG;
      setTemplateType(targetType);
      setDepartment(deptObj?.name ? DEPARTMENT_META[targetType]?.label || deptObj.name : tmpl.department);
      if (deptObj?._id) setDepartmentId(deptObj._id);

      setTitle(tmpl.title);
      setSubTitle(tmpl.subTitle || "");
      setAcademicSession(tmpl.academicSession || "2026-27");
      setDayNumber(tmpl.dayNumber || "");
      setFooterNotes(tmpl.footerNotes || "");
      setSlotsConfig(cloneDeep(tmpl.slotsConfig || []));

      if (targetType === "MEG") {
        setMegColumns(cloneDeep(tmpl.megColumns || []));
        setMegCells(cloneDeep(tmpl.megCells || {}));
        setRows([]);
      } else if (targetType === "BTECH") {
        setBtechColumns(cloneDeep(tmpl.btechColumns || []));
        setBtechCells(cloneDeep(tmpl.btechCells || {}));
        setRows([]);
      } else {
        setRows(cloneDeep(tmpl.rows || []));
      }

      setActiveCell(null);
      loadDeptMetaAndFaculty(deptObj?._id || "", deptObj?.name || tmpl.department, targetType);
    },
    [loadDeptMetaAndFaculty]
  );

  // Initialize Editor (Edit Mode or Create Mode)
  useEffect(() => {
    if (staffCtx.role === "superadmin") {
      setIsLoading(false);
      return;
    }
    const init = async () => {
      if (isEditMode) {
        try {
          setIsLoading(true);
          const scheduleRes = await scheduleService.getScheduleById(id);
          const s = scheduleRes?.data;
          if (!s) return;

          const resolvedType = detectScheduleTemplateType(s);
          const tmpl = DEPARTMENT_TEMPLATE_DEFAULTS[resolvedType] || DEPARTMENT_TEMPLATE_DEFAULTS.ITEG;

          setTemplateType(resolvedType);
          setDepartmentId(s.departmentId?._id || s.departmentId || "");
          setDepartment(s.department || DEPARTMENT_META[resolvedType]?.label || "ITEG");
          setTitle(s.title || tmpl.title);
          setSubTitle(s.subTitle || tmpl.subTitle || "");
          setAcademicSession(s.academicSession || tmpl.academicSession || "2026-27");
          setFormattedDate(s.formattedDate || "");
          setDayName(s.dayName || "");
          setDayNumber(s.dayNumber || "");
          setMonthYear(s.monthYear || "");
          setFooterNotes(s.footerNotes || "");
          setStatus(s.status || "published");

          if (s.scheduleDate) {
            setDateInput(toInputDate(s.scheduleDate));
          }

          if (Array.isArray(s.slotsConfig) && s.slotsConfig.length > 0) {
            setSlotsConfig(s.slotsConfig);
          } else {
            setSlotsConfig(cloneDeep(tmpl.slotsConfig));
          }

          if (resolvedType === "MEG") {
            setMegColumns(
              Array.isArray(s.megColumns) && s.megColumns.length > 0
                ? s.megColumns
                : cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.MEG.megColumns)
            );
            setMegCells(s.megCells && Object.keys(s.megCells).length > 0 ? s.megCells : {});
          } else if (resolvedType === "BTECH") {
            setBtechColumns(
              Array.isArray(s.btechColumns) && s.btechColumns.length > 0
                ? s.btechColumns
                : cloneDeep(DEPARTMENT_TEMPLATE_DEFAULTS.BTECH.btechColumns)
            );
            setBtechCells(s.btechCells && Object.keys(s.btechCells).length > 0 ? s.btechCells : {});
          } else {
            const normalizedRows = (s.rows || []).map((r, i) => ({
              ...r,
              sNo: r.sNo || i + 1,
              levelBreakdown: Array.isArray(r.levelBreakdown) ? r.levelBreakdown : [],
              slots: {
                slot_1: r.slot1 || { rawText: "" },
                slot_2: r.slot2 || { rawText: "" },
                slot_3: r.slot3 || { rawText: "" },
                ...(r.slots || {}),
              },
            }));
            setRows(normalizedRows.length > 0 ? normalizedRows : cloneDeep(tmpl.rows));
          }

          await loadDeptMetaAndFaculty(
            s.departmentId?._id || s.departmentId || "",
            s.department || "",
            resolvedType
          );
        } catch (err) {
          console.error("Init schedule editor error:", err);
          toast.error(err?.response?.data?.message || "Failed to load schedule data");
          if (err?.response?.status === 403) {
            navigate("/daily-schedule");
          }
        } finally {
          setIsLoading(false);
        }
      } else if (!hasInitializedNew) {
        // Create mode: wait briefly if departments haven't resolved, or resolve from URL/staffCtx
        const queryDeptId = searchParams.get("departmentId") || "";
        const queryTemplate = searchParams.get("templateType") || "";

        if (!staffCtx.isGlobalRole) {
          setHasInitializedNew(true);
          try {
            setIsLoading(true);
            const tmplRes = await scheduleService.getDefaultTemplate();
            const ctx = tmplRes?.departmentContext;
            if (ctx) {
              applyTemplateDefaults(ctx.templateType || staffCtx.templateType, {
                _id: ctx.departmentId || staffCtx.departmentId,
                name: ctx.departmentFullName || ctx.department || staffCtx.departmentName,
              });
            } else {
              applyTemplateDefaults(staffCtx.templateType, {
                _id: staffCtx.departmentId,
                name: staffCtx.departmentName,
              });
            }
          } catch (err) {
            const msg = err?.response?.data?.message;
            if (err?.response?.status === 403 && msg) {
              toast.error(msg);
              navigate("/daily-schedule");
              return;
            }
            applyTemplateDefaults(staffCtx.templateType, {
              _id: staffCtx.departmentId,
              name: staffCtx.departmentName,
            });
          } finally {
            setIsLoading(false);
          }
        } else if (!isDeptsLoading || departments.length > 0 || queryTemplate) {
          let targetDept = null;
          if (queryDeptId) {
            targetDept = departments.find((d) => String(d._id) === String(queryDeptId));
          }
          if (!targetDept && queryTemplate) {
            targetDept = departments.find((d) => detectScheduleTemplateType(d) === queryTemplate);
          }
          if (!targetDept && departments.length > 0) {
            targetDept = departments.find((d) => detectScheduleTemplateType(d) === "ITEG") || departments[0];
          }

          const resolvedType = queryTemplate
            ? detectScheduleTemplateType(queryTemplate)
            : targetDept
            ? detectScheduleTemplateType(targetDept)
            : "ITEG";

          applyTemplateDefaults(resolvedType, targetDept);
          setHasInitializedNew(true);
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };

    init();
  }, [
    id,
    isEditMode,
    isDeptsLoading,
    departments,
    staffCtx,
    hasInitializedNew,
    searchParams,
    applyTemplateDefaults,
    loadDeptMetaAndFaculty,
    navigate,
  ]);

  // Department change handler (for superadmin/admin)
  const handleDepartmentSelect = (selectedVal) => {
    if (!staffCtx.isGlobalRole) return;

    // selectedVal can be a department _id or fallback template key ("ITEG", "MEG", "BEG", "BTECH")
    const deptObj = departments.find((d) => String(d._id) === String(selectedVal));
    const nextType = deptObj
      ? detectScheduleTemplateType(deptObj)
      : detectScheduleTemplateType(selectedVal);

    setDepartmentId(deptObj?._id || "");
    if (!isEditMode) {
      applyTemplateDefaults(nextType, deptObj || null);
      toast.info(`Switched to ${DEPARTMENT_META[nextType]?.label || nextType} official template`);
    } else {
      setTemplateType(nextType);
      setDepartment(DEPARTMENT_META[nextType]?.label || deptObj?.name || nextType);
    }
  };

  // Explicit Template Layout switch (for superadmin/admin)
  const handleTemplateTypeSwitch = (nextType) => {
    if (!staffCtx.isGlobalRole) return;
    const matchedDept =
      departments.find((d) => detectScheduleTemplateType(d) === nextType) || null;
    if (!isEditMode) {
      applyTemplateDefaults(nextType, matchedDept);
      toast.info(`Switched to ${DEPARTMENT_META[nextType]?.label || nextType} official template`);
    } else {
      setTemplateType(nextType);
      if (matchedDept?._id) setDepartmentId(matchedDept._id);
      setDepartment(DEPARTMENT_META[nextType]?.label || nextType);
    }
  };

  // Date change handler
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

  // Slot & Break Management
  const handleAddSlot = (type = "lecture") => {
    const isLecture = type === "lecture";
    const lectureCount = slotsConfig.filter((s) => s.type === "lecture").length;
    const breakCount = slotsConfig.filter((s) => s.type === "break").length;

    const newId = isLecture ? `slot_${Date.now()}` : `break_${Date.now()}`;
    const newTitle = isLecture
      ? `Slot ${lectureCount + 1}`
      : breakCount === 0
      ? "Lunch Break"
      : "Tea break";
    const newTime = isLecture ? "03:30 PM to 04:30 PM" : "01:30 PM to 01:50 PM";

    setSlotsConfig((prev) => [...prev, { id: newId, type, title: newTitle, time: newTime }]);

    if (isLecture) {
      if (templateType === "ITEG" || templateType === "BEG") {
        setRows((prev) =>
          prev.map((r) => ({
            ...r,
            slots: { ...(r.slots || {}), [newId]: { rawText: "" } },
          }))
        );
      }
    }

    toast.success(`Added ${isLecture ? `Lecture (${newTitle})` : `Break (${newTitle})`}!`);
  };

  const handleDeleteSlot = (slotId) => {
    const slotToDelete = slotsConfig.find((s) => s.id === slotId);
    if (!slotToDelete) return;

    if (
      slotToDelete.type === "lecture" &&
      slotsConfig.filter((s) => s.type === "lecture").length <= 1
    ) {
      toast.warning("Schedule must have at least one lecture slot.");
      return;
    }

    setSlotsConfig((prev) => prev.filter((s) => s.id !== slotId));

    if (templateType === "MEG") {
      setMegCells((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    } else if (templateType === "BTECH") {
      setBtechCells((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    } else {
      setRows((prev) =>
        prev.map((r) => {
          const nextSlots = { ...(r.slots || {}) };
          delete nextSlots[slotId];
          return { ...r, slots: nextSlots };
        })
      );
    }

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
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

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
  };

  const handleApplyPreset = (preset) => {
    setSlotsConfig(cloneDeep(preset.slotsConfig));
    if (templateType === "ITEG" || templateType === "BEG") {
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
    }
    toast.info(`Applied preset: ${preset.name}`);
  };

  // ==================== ITEG & BEG ROW HANDLERS ====================
  const handleAddRow = () => {
    const emptySlots = {};
    slotsConfig.forEach((s) => {
      if (s.type === "lecture") emptySlots[s.id] = { rawText: "" };
    });

    setRows((prev) => [
      ...prev,
      {
        sNo: prev.length + 1,
        className: "",
        groupName: "",
        netStrengthText: "",
        levelBreakdown: templateType === "BEG" ? [{ label: "1A-0", strength: 0 }] : [],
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
    setRows((prev) => prev.filter((_, i) => i !== index).map((r, i) => ({ ...r, sNo: i + 1 })));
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
      clone[index] = { ...clone[index], [field]: value };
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
          [slotId]: { ...currentSlotData, rawText: value },
        },
      };
      return clone;
    });
  };

  const adjustRowClassSpan = useCallback(
    (rowIdx, slotId, { rowDelta = 0, colDelta = 0, reset = false } = {}) => {
      if (rowIdx < 0 || rowIdx >= rows.length) return;
      const slotIdx = slotsConfig.findIndex((s) => s.id === slotId);
      if (slotIdx === -1) return;

      setRows((prev) => {
        const copy = [...prev];
        const targetRow = { ...copy[rowIdx] };
        const currentSlots = { ...(targetRow.slots || {}) };
        const fallbackLegacy =
          slotId === "slot_1"
            ? targetRow.slot1
            : slotId === "slot_2"
            ? targetRow.slot2
            : slotId === "slot_3"
            ? targetRow.slot3
            : targetRow[slotId];
        const curr = { ...(fallbackLegacy || {}), ...(currentSlots[slotId] || {}) };

        if (reset) {
          currentSlots[slotId] = { ...curr, rowSpan: 1, colSpan: 1 };
        } else {
          const nextRowSpan = Math.max(
            1,
            Math.min(prev.length - rowIdx, (Number(curr.rowSpan) || 1) + rowDelta)
          );
          const nextColSpan = Math.max(
            1,
            Math.min(slotsConfig.length - slotIdx, (Number(curr.colSpan) || 1) + colDelta)
          );
          currentSlots[slotId] = { ...curr, rowSpan: nextRowSpan, colSpan: nextColSpan };
        }

        targetRow.slots = currentSlots;
        copy[rowIdx] = targetRow;
        return copy;
      });
    },
    [rows.length, slotsConfig]
  );

  const handleUnmergeRow = (rowIdx, slotId) => {
    adjustRowClassSpan(rowIdx, slotId, { reset: true });
  };

  // BEG Level Breakdown handlers
  const handleBegAddLevelItem = (rowIdx) => {
    setRows((prev) => {
      const copy = [...prev];
      const currLevels = Array.isArray(copy[rowIdx].levelBreakdown) ? copy[rowIdx].levelBreakdown : [];
      copy[rowIdx] = {
        ...copy[rowIdx],
        levelBreakdown: [...currLevels, { label: "", strength: 0 }],
      };
      return copy;
    });
  };

  const handleBegUpdateLevelItem = (rowIdx, lvlIdx, val) => {
    setRows((prev) => {
      const copy = [...prev];
      const levels = [...(copy[rowIdx].levelBreakdown || [])];
      const numMatch = val.match(/(\d+)\s*$/);
      levels[lvlIdx] = {
        label: val,
        strength: numMatch ? Number(numMatch[1]) : 0,
      };
      copy[rowIdx] = { ...copy[rowIdx], levelBreakdown: levels };
      return copy;
    });
  };

  const handleBegRemoveLevelItem = (rowIdx, lvlIdx) => {
    setRows((prev) => {
      const copy = [...prev];
      const levels = (copy[rowIdx].levelBreakdown || []).filter((_, i) => i !== lvlIdx);
      copy[rowIdx] = { ...copy[rowIdx], levelBreakdown: levels };
      return copy;
    });
  };

  // ==================== MEG COLUMN & CELL HANDLERS ====================
  const handleAddMegColumn = () => {
    const newId = `col_${Date.now()}`;
    const lastGroup = megColumns[megColumns.length - 1]?.classGroup || "MEG-1";
    setMegColumns((prev) => [
      ...prev,
      { id: newId, classGroup: lastGroup, detailLabel: "Course", strength: 0, level: "1A" },
    ]);
  };

  const handleRemoveMegColumn = (colId) => {
    if (megColumns.length <= 1) {
      toast.warning("MEG schedule needs at least one column.");
      return;
    }
    setMegColumns((prev) => prev.filter((c) => c.id !== colId));
  };

  const handleUpdateMegColumn = (idx, field, value) => {
    setMegColumns((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const handleUpdateMegCell = (slotId, colId, rawText) => {
    setMegCells((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] || {}),
        [colId]: { ...(prev[slotId]?.[colId] || {}), rawText },
      },
    }));
  };

  const adjustSlotGridSpan = useCallback(
    (mode, slotIdx, colId, { rowDelta = 0, colDelta = 0, reset = false } = {}) => {
      const slot = slotsConfig[slotIdx];
      const cols = mode === "MEG" ? megColumns : btechColumns;
      const colIdx = cols.findIndex((c) => c.id === colId);
      if (!slot || colIdx === -1) return;

      const setter = mode === "MEG" ? setMegCells : setBtechCells;
      setter((prev) => {
        const curr = prev[slot.id]?.[colId] || { rawText: "", rowSpan: 1, colSpan: 1 };
        if (reset) {
          return {
            ...prev,
            [slot.id]: {
              ...(prev[slot.id] || {}),
              [colId]: { ...curr, rowSpan: 1, colSpan: 1 },
            },
          };
        }

        let maxRowAllowed = 1;
        for (let j = slotIdx + 1; j < slotsConfig.length; j++) {
          if (slotsConfig[j].type === "break" || slotsConfig[j].isMerged) break;
          maxRowAllowed++;
        }
        const maxColAllowed = cols.length - colIdx;

        const nextRowSpan = Math.max(
          1,
          Math.min(maxRowAllowed, (Number(curr.rowSpan) || 1) + rowDelta)
        );
        const nextColSpan = Math.max(
          1,
          Math.min(maxColAllowed, (Number(curr.colSpan) || 1) + colDelta)
        );

        return {
          ...prev,
          [slot.id]: {
            ...(prev[slot.id] || {}),
            [colId]: { ...curr, rowSpan: nextRowSpan, colSpan: nextColSpan },
          },
        };
      });
    },
    [slotsConfig, megColumns, btechColumns]
  );

  const handleMegColSpan = (slotId, colIdx, delta) => {
    const col = megColumns[colIdx];
    const slotIdx = slotsConfig.findIndex((s) => s.id === slotId);
    if (!col || slotIdx === -1) return;
    if (delta < 0) {
      adjustSlotGridSpan("MEG", slotIdx, col.id, { reset: true });
    } else {
      adjustSlotGridSpan("MEG", slotIdx, col.id, { colDelta: delta });
    }
  };

  // ==================== BTECH COLUMN & CELL HANDLERS ====================
  const handleAddBtechColumn = () => {
    const newId = `col_${Date.now()}`;
    const last = btechColumns[btechColumns.length - 1] || {};
    setBtechColumns((prev) => [
      ...prev,
      {
        id: newId,
        yearLabel: last.yearLabel || "THIRD YEAR",
        dayLabel: last.dayLabel || "Day: 1",
        branchName: "Branch",
        classroom: "Room",
        themeColor: "blue",
      },
    ]);
  };

  const handleRemoveBtechColumn = (colId) => {
    if (btechColumns.length <= 1) {
      toast.warning("B.Tech schedule needs at least one branch column.");
      return;
    }
    setBtechColumns((prev) => prev.filter((c) => c.id !== colId));
  };

  const handleUpdateBtechColumn = (idx, field, value) => {
    setBtechColumns((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const handleUpdateBtechCell = (slotId, colId, rawText) => {
    setBtechCells((prev) => ({
      ...prev,
      [slotId]: {
        ...(prev[slotId] || {}),
        [colId]: { ...(prev[slotId]?.[colId] || {}), rawText },
      },
    }));
  };

  const handleBtechRowSpan = (slotIdx, colId, delta) => {
    if (delta < 0) {
      adjustSlotGridSpan("BTECH", slotIdx, colId, { reset: true });
    } else {
      adjustSlotGridSpan("BTECH", slotIdx, colId, { rowDelta: delta });
    }
  };

  // ==================== SPAN MAPS ====================
  const classGridState = useMemo(() => buildClassGridSpanMap(rows, slotsConfig), [rows, slotsConfig]);
  const slotSpanMaps = classGridState.map;

  const megGridState = useMemo(
    () => buildSlotGridSpanMap(slotsConfig, megColumns, megCells),
    [slotsConfig, megColumns, megCells]
  );
  const megSpanMap = megGridState.map;

  const btechGridState = useMemo(
    () => buildSlotGridSpanMap(slotsConfig, btechColumns, btechCells),
    [slotsConfig, btechColumns, btechCells]
  );
  const btechSpanMap = btechGridState.map;

  // Unified Row / Column Merge state for currently focused cell across ALL 4 templates
  const activeMergeState = useMemo(() => {
    if (!activeCell) {
      return {
        hasSelection: false,
        cellLabel: "",
        rowSpan: 1,
        colSpan: 1,
        isMerged: false,
        canMergeRow: false,
        canMergeCol: false,
      };
    }

    if (activeCell.mode === "MEG" || activeCell.mode === "BTECH") {
      const isMegMode = activeCell.mode === "MEG";
      const cols = isMegMode ? megColumns : btechColumns;
      const spanMap = isMegMode ? megSpanMap : btechSpanMap;
      const coverage = isMegMode ? megGridState.coverage : btechGridState.coverage;
      const slotIdx = slotsConfig.findIndex((s) => s.id === activeCell.slotId);
      const colIdx = cols.findIndex((c) => c.id === activeCell.colId);
      const spanInfo = spanMap?.[activeCell.slotId]?.[activeCell.colId];

      if (slotIdx === -1 || colIdx === -1 || !spanInfo?.isRendered) {
        return {
          hasSelection: false,
          cellLabel: "",
          rowSpan: 1,
          colSpan: 1,
          isMerged: false,
          canMergeRow: false,
          canMergeCol: false,
        };
      }

      const rowSpan = spanInfo.rowSpan || 1;
      const colSpan = spanInfo.colSpan || 1;

      // Check if next lecture slot row below can be merged across [colIdx .. colIdx + colSpan - 1]
      const nextSlotIdx = slotIdx + rowSpan;
      const nextSlot = slotsConfig[nextSlotIdx];
      let canMergeRow =
        Boolean(nextSlot) && nextSlot.type === "lecture" && !nextSlot.isMerged;
      if (canMergeRow) {
        for (let c = colIdx; c < colIdx + colSpan; c++) {
          if (coverage?.[nextSlot.id]?.[cols[c]?.id]) {
            canMergeRow = false;
            break;
          }
        }
      }

      // Check if next column to right can be merged across [slotIdx .. slotIdx + rowSpan - 1]
      const nextColIdx = colIdx + colSpan;
      const nextCol = cols[nextColIdx];
      let canMergeCol = Boolean(nextCol);
      if (canMergeCol) {
        for (let r = slotIdx; r < slotIdx + rowSpan; r++) {
          if (coverage?.[slotsConfig[r]?.id]?.[nextCol.id]) {
            canMergeCol = false;
            break;
          }
        }
      }

      const colObj = cols[colIdx];
      const slotObj = slotsConfig[slotIdx];
      const colName = isMegMode
        ? `${colObj.classGroup || "Class"} (${colObj.detailLabel || ""})`
        : `${colObj.yearLabel || ""} ${colObj.branchName || ""}`.trim();

      return {
        hasSelection: true,
        cellLabel: `${slotObj?.title || slotObj?.time || "Slot"} · ${colName}`,
        rowSpan,
        colSpan,
        isMerged: rowSpan > 1 || colSpan > 1,
        canMergeRow,
        canMergeCol,
      };
    }

    // ITEG & BEG
    const rIdx = activeCell.rowIdx;
    const sIdx = slotsConfig.findIndex((s) => s.id === activeCell.slotId);
    const spanInfo = slotSpanMaps?.[activeCell.slotId]?.[rIdx];
    if (rIdx === undefined || rIdx < 0 || sIdx === -1 || !spanInfo?.isRendered) {
      return {
        hasSelection: false,
        cellLabel: "",
        rowSpan: 1,
        colSpan: 1,
        isMerged: false,
        canMergeRow: false,
        canMergeCol: false,
      };
    }

    const rowSpan = spanInfo.rowSpan || 1;
    const colSpan = spanInfo.colSpan || 1;
    const coverage = classGridState.coverage;

    // Can extend down to rowIdx + rowSpan across [sIdx .. sIdx + colSpan - 1]?
    const nextRowIdx = rIdx + rowSpan;
    let canMergeRow = nextRowIdx < rows.length;
    if (canMergeRow) {
      for (let c = sIdx; c < sIdx + colSpan; c++) {
        if (coverage?.[slotsConfig[c]?.id]?.[nextRowIdx]) {
          canMergeRow = false;
          break;
        }
      }
    }

    // Can extend right to sIdx + colSpan (must be lecture & not merged) across [rIdx .. rIdx + rowSpan - 1]?
    const nextSlotIdx = sIdx + colSpan;
    const nextSlot = slotsConfig[nextSlotIdx];
    let canMergeCol =
      Boolean(nextSlot) && nextSlot.type === "lecture" && !nextSlot.isMerged;
    if (canMergeCol) {
      for (let r = rIdx; r < rIdx + rowSpan; r++) {
        if (coverage?.[nextSlot.id]?.[r]) {
          canMergeCol = false;
          break;
        }
      }
    }

    const rowObj = rows[rIdx];
    const slotObj = slotsConfig[sIdx];
    return {
      hasSelection: true,
      cellLabel: `${rowObj?.className || rowObj?.groupName || `Row ${rIdx + 1}`} · ${slotObj?.title || "Slot"}`,
      rowSpan,
      colSpan,
      isMerged: rowSpan > 1 || colSpan > 1,
      canMergeRow,
      canMergeCol,
    };
  }, [
    activeCell,
    megColumns,
    btechColumns,
    megSpanMap,
    btechSpanMap,
    megGridState.coverage,
    btechGridState.coverage,
    slotsConfig,
    slotSpanMaps,
    classGridState.coverage,
    rows,
  ]);

  const handleActiveMergeRow = () => {
    if (!activeMergeState.canMergeRow || !activeCell) return;
    if (activeCell.mode === "MEG" || activeCell.mode === "BTECH") {
      const slotIdx = slotsConfig.findIndex((s) => s.id === activeCell.slotId);
      adjustSlotGridSpan(activeCell.mode, slotIdx, activeCell.colId, { rowDelta: 1 });
    } else {
      adjustRowClassSpan(activeCell.rowIdx, activeCell.slotId, { rowDelta: 1 });
    }
  };

  const handleActiveMergeCol = () => {
    if (!activeMergeState.canMergeCol || !activeCell) return;
    if (activeCell.mode === "MEG" || activeCell.mode === "BTECH") {
      const slotIdx = slotsConfig.findIndex((s) => s.id === activeCell.slotId);
      adjustSlotGridSpan(activeCell.mode, slotIdx, activeCell.colId, { colDelta: 1 });
    } else {
      adjustRowClassSpan(activeCell.rowIdx, activeCell.slotId, { colDelta: 1 });
    }
  };

  const handleActiveUnmerge = () => {
    if (!activeMergeState.isMerged || !activeCell) return;
    if (activeCell.mode === "MEG" || activeCell.mode === "BTECH") {
      const slotIdx = slotsConfig.findIndex((s) => s.id === activeCell.slotId);
      adjustSlotGridSpan(activeCell.mode, slotIdx, activeCell.colId, { reset: true });
    } else {
      adjustRowClassSpan(activeCell.rowIdx, activeCell.slotId, { reset: true });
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

    let currentVal = "";
    if (activeCell.mode === "MEG") {
      currentVal = megCells?.[activeCell.slotId]?.[activeCell.colId]?.rawText || "";
    } else if (activeCell.mode === "BTECH") {
      currentVal = btechCells?.[activeCell.slotId]?.[activeCell.colId]?.rawText || "";
    } else {
      currentVal = rows[activeCell.rowIdx]?.slots?.[activeCell.slotId]?.rawText || "";
    }

    let newVal = "";
    if (!currentVal.trim()) {
      newVal = templateType === "BEG" ? `${facultyName} - ` : `Practice (${facultyName})`;
    } else if (currentVal.includes("(") && currentVal.includes(")")) {
      newVal = currentVal.replace(/\(.*?\)/, `(${facultyName})`);
    } else {
      newVal = `${currentVal.trim()} (${facultyName})`;
    }

    if (activeCell.mode === "MEG") {
      const simMegCells = {
        ...megCells,
        [activeCell.slotId]: {
          ...(megCells[activeCell.slotId] || {}),
          [activeCell.colId]: { ...(megCells[activeCell.slotId]?.[activeCell.colId] || {}), rawText: newVal },
        },
      };
      const { conflicts, conflictingCellKeys } = findFacultySlotConflicts({
        templateType,
        slotsConfig,
        megColumns,
        megCells: simMegCells,
      });
      if (conflictingCellKeys.has(`${activeCell.slotId}::col::${activeCell.colId}`) && conflicts.length > 0) {
        const match = conflicts.find((c) => c.slotId === activeCell.slotId) || conflicts[0];
        setErrorPopup({
          title: "Faculty Slot Conflict",
          subtitle: `${match.slotTitle} already assigned`,
          message: `Duplicate lecture in ${match.slotTitle}: ${facultyName} is already assigned to ${match.classes.join(" & ")}.`,
        });
        return;
      }
      handleUpdateMegCell(activeCell.slotId, activeCell.colId, newVal);
    } else if (activeCell.mode === "BTECH") {
      const simBtechCells = {
        ...btechCells,
        [activeCell.slotId]: {
          ...(btechCells[activeCell.slotId] || {}),
          [activeCell.colId]: { ...(btechCells[activeCell.slotId]?.[activeCell.colId] || {}), rawText: newVal },
        },
      };
      const { conflicts, conflictingCellKeys } = findFacultySlotConflicts({
        templateType,
        slotsConfig,
        btechColumns,
        btechCells: simBtechCells,
      });
      if (conflictingCellKeys.has(`${activeCell.slotId}::col::${activeCell.colId}`) && conflicts.length > 0) {
        const match = conflicts[0];
        setErrorPopup({
          title: "Faculty Slot Conflict",
          subtitle: `${match.slotTitle} already assigned`,
          message: `Duplicate lecture in ${match.slotTitle}: ${facultyName} is already assigned to ${match.classes.join(" & ")}.`,
        });
        return;
      }
      handleUpdateBtechCell(activeCell.slotId, activeCell.colId, newVal);
    } else {
      const simRows = rows.map((r, i) =>
        i === activeCell.rowIdx
          ? {
              ...r,
              slots: {
                ...(r.slots || {}),
                [activeCell.slotId]: { ...(r.slots?.[activeCell.slotId] || {}), rawText: newVal },
              },
            }
          : r
      );
      const { conflicts, conflictingCellKeys } = findFacultySlotConflicts({
        templateType,
        slotsConfig,
        rows: simRows,
      });
      if (conflictingCellKeys.has(`${activeCell.slotId}::row::${activeCell.rowIdx}`) && conflicts.length > 0) {
        const match = conflicts.find((c) => c.slotId === activeCell.slotId) || conflicts[0];
        setErrorPopup({
          title: "Faculty Slot Conflict",
          subtitle: `${match.slotTitle} already assigned`,
          message: `Duplicate lecture in ${match.slotTitle}: ${facultyName} is already assigned to ${match.classes.join(" & ")}.`,
        });
        return;
      }
      handleSlotChange(activeCell.rowIdx, activeCell.slotId, newVal);
    }
  };

  const handleCellKeyDown = (e, rowIdx, colField) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (rowIdx === rows.length - 1) handleAddRow();
      setTimeout(() => {
        const nextInput = document.querySelector(`[data-cell="${rowIdx + 1}-${colField}"]`);
        if (nextInput) nextInput.focus();
      }, 50);
    }
  };

  const handleLoadSample = () => {
    const matchedDept = departments.find((d) => String(d._id) === String(departmentId)) || null;
    applyTemplateDefaults(templateType, matchedDept);
    toast.success(`Loaded official ${DEPARTMENT_META[templateType]?.label || templateType} sample!`);
  };

  const handleClearTable = () => {
    if (templateType === "MEG") {
      setMegCells({});
    } else if (templateType === "BTECH") {
      setBtechCells({});
    } else {
      const emptySlots = {};
      slotsConfig.forEach((s) => {
        if (s.type === "lecture") emptySlots[s.id] = { rawText: "" };
      });
      setRows([
        {
          sNo: 1,
          className: "",
          groupName: "",
          netStrengthText: "",
          levelBreakdown: templateType === "BEG" ? [{ label: "", strength: 0 }] : [],
          strength: 0,
          slots: emptySlots,
        },
      ]);
    }
    toast.info("Cleared schedule entries");
  };

  const totalStrength = useMemo(() => {
    if (templateType === "MEG") {
      return megColumns.reduce((sum, c) => sum + (Number(c.strength) || 0), 0);
    }
    return rows.reduce((sum, r) => sum + (Number(r.strength) || 0), 0);
  }, [templateType, megColumns, rows]);

  const currentScheduleData = {
    title,
    subTitle,
    academicSession,
    scheduleDate: dateInput,
    formattedDate,
    dayName,
    dayNumber,
    monthYear,
    departmentId: departmentId || undefined,
    department,
    templateType,
    status,
    slotsConfig,
    slot1Time: slotsConfig.find((s) => s.id === "slot_1" || s.title?.toLowerCase().includes("slot 1"))?.time || "10:00 AM to 11:20 AM",
    break1Time: slotsConfig.find((s) => s.type === "break")?.time || "11:20 AM to 12:00 PM",
    break1Label: slotsConfig.find((s) => s.type === "break")?.title || "Lunch Break",
    slot2Time: slotsConfig.find((s) => s.id === "slot_2" || s.title?.toLowerCase().includes("slot 2"))?.time || "12:00 PM to 01:30 PM",
    break2Time: slotsConfig.filter((s) => s.type === "break")[1]?.time || "1:30 PM to 1:50 PM",
    break2Label: slotsConfig.filter((s) => s.type === "break")[1]?.title || "Tea break",
    slot3Time: slotsConfig.find((s) => s.id === "slot_3" || s.title?.toLowerCase().includes("slot 3"))?.time || "01:50 PM to 03:30 PM",
    rows:
      templateType === "ITEG" || templateType === "BEG"
        ? rows.map((r) => {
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
          })
        : [],
    megColumns: templateType === "MEG" ? megColumns : [],
    megCells: templateType === "MEG" ? megCells : {},
    btechColumns: templateType === "BTECH" ? btechColumns : [],
    btechCells: templateType === "BTECH" ? btechCells : {},
    footerNotes,
    totalStrength,
  };

  // Real-time faculty duplicate-per-slot conflict check
  const facultyConflictInfo = useMemo(
    () =>
      findFacultySlotConflicts({
        templateType,
        slotsConfig,
        rows: currentScheduleData.rows,
        megColumns,
        megCells,
        btechColumns,
        btechCells,
      }),
    [templateType, slotsConfig, rows, megColumns, megCells, btechColumns, btechCells]
  );

  const handleSave = async (publishStatus = "published") => {
    if (!dateInput || !formattedDate) {
      setErrorPopup({
        title: "Invalid Schedule Date",
        subtitle: "Required field missing",
        message: "Please select a valid schedule date before saving.",
      });
      return;
    }

    if ((templateType === "ITEG" || templateType === "BEG") && (!rows || rows.length === 0)) {
      setErrorPopup({
        title: "Empty Schedule Table",
        subtitle: "At least one row required",
        message: "Please add at least one class row to the schedule.",
      });
      return;
    }
    if (templateType === "MEG" && (!megColumns || megColumns.length === 0)) {
      setErrorPopup({
        title: "Empty MEG Schedule",
        subtitle: "At least one column required",
        message: "Please add at least one column to the MEG schedule.",
      });
      return;
    }
    if (templateType === "BTECH" && (!btechColumns || btechColumns.length === 0)) {
      setErrorPopup({
        title: "Empty B.Tech Schedule",
        subtitle: "At least one branch required",
        message: "Please add at least one branch column to the B.Tech schedule.",
      });
      return;
    }

    if (facultyConflictInfo.conflicts.length > 0) {
      const first = facultyConflictInfo.conflicts[0];
      setErrorPopup({
        title: "Faculty Slot Conflict",
        subtitle: `${first.slotTitle} has duplicate assignment`,
        message: `Duplicate lecture in ${first.slotTitle}: ${first.facultyName} is already assigned to ${first.classes.join(" and ")}. One faculty can take only a single lecture per slot.`,
      });
      return;
    }

    try {
      setIsSaving(true);
      const payload = { ...currentScheduleData, status: publishStatus };

      if (isEditMode) {
        await scheduleService.updateSchedule(id, payload);
        toast.success("Schedule updated successfully!");
      } else {
        await scheduleService.createSchedule(payload);
        toast.success(`${DEPARTMENT_META[templateType]?.label || department} schedule created successfully!`);
      }

      navigate("/daily-schedule");
    } catch (error) {
      console.error("Save schedule error:", error);
      setErrorPopup(buildScheduleErrorInfo(error, "Unable to Save Schedule", "Failed to save schedule"));
    } finally {
      setIsSaving(false);
    }
  };

  const currentPresets = DEPARTMENT_TEMPLATE_DEFAULTS[templateType]?.presets || [];
  const deptMeta = DEPARTMENT_META[templateType] || DEPARTMENT_META.ITEG;

  if (staffCtx.role === "superadmin") {
    return <Navigate to="/daily-schedule" replace />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader />
      </div>
    );
  }

  return (
    <>
      <SecurityHelmet
        title={isEditMode ? `Edit ${deptMeta.label} Schedule` : `Create ${deptMeta.label} Schedule`}
        description="Configure department-wise Daily Schedule slots, classes, and faculty assignments."
      />
      <Header
        title={isEditMode ? `Edit ${deptMeta.label} Schedule` : `Create ${deptMeta.label} Schedule`}
        subtitle={`Configure ${deptMeta.fullName} daily timetable, slots, and faculty assignments`}
        badge={formattedDate ? `${formattedDate} (${dayName})` : "New Schedule"}
        showBack={true}
        onBackClick={() => navigate("/daily-schedule")}
      >
        <div className="flex items-center gap-2 flex-wrap">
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

      <div className="p-3 sm:p-4 lg:p-5 w-full min-h-screen bg-gray-50/50 space-y-3.5">
        {activeTab === "preview" ? (
          <ScheduleTemplateView
            schedule={currentScheduleData}
            onEdit={() => setActiveTab("editor")}
            allowExport={false}
          />
        ) : (
          <div className="space-y-2.5">
            {/* 1. CONTROL STRIP */}
            <div className="bg-white rounded-xl border border-gray-200 p-2.5 sm:p-3 shadow-2xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Left Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Department Selector (Global roles) or Locked Dept Badge (Dept-scoped) */}
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                      <Building2 size={14} className="text-orange-500 shrink-0" />
                      <span>Dept:</span>
                    </span>
                    {staffCtx.isGlobalRole ? (
                      <SelectDropdown
                        value={String(departmentId || templateType)}
                        onChange={(val) => val && handleDepartmentSelect(val)}
                        disabled={isEditMode}
                        usePortal={true}
                        placeholder="Select Department"
                        options={
                          departments.length > 0
                            ? departments.map((d) => ({
                                value: String(d._id),
                                label: d.name,
                              }))
                            : [
                                { value: "ITEG", label: "ITEG" },
                                { value: "MEG", label: "MEG" },
                                { value: "BEG", label: "BEG" },
                                { value: "BTECH", label: "B.Tech" },
                              ]
                        }
                        className="min-w-[140px]"
                        buttonClassName={`h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-800 font-bold transition-colors focus:outline-none shadow-2xs ${
                          isEditMode
                            ? "opacity-60 cursor-not-allowed bg-gray-50"
                            : "cursor-pointer hover:border-orange-400"
                        }`}
                      />
                    ) : (
                      <span className={`px-2.5 py-1 text-[11px] font-bold rounded-xl border ${deptMeta.badgeClass}`}>
                        {department}
                      </span>
                    )}
                  </div>

                  {/* Template Layout Selector (Global roles) */}
                  {staffCtx.isGlobalRole && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-gray-500">Template:</span>
                      <SelectDropdown
                        value={String(templateType)}
                        onChange={(val) => val && handleTemplateTypeSwitch(val)}
                        usePortal={true}
                        placeholder="Select Template"
                        options={[
                          { value: "ITEG", label: "ITEG Format" },
                          { value: "MEG", label: "MEG Format" },
                          { value: "BEG", label: "BEG Format" },
                          { value: "BTECH", label: "B.Tech (SSEC) Format" },
                        ]}
                        className="min-w-[155px]"
                        buttonClassName="h-9 w-full flex items-center justify-between gap-2 px-3 border border-gray-200 bg-white rounded-xl text-xs text-gray-800 font-bold transition-colors cursor-pointer hover:border-orange-400 focus:outline-none shadow-2xs"
                      />
                    </div>
                  )}

                  {/* Date Picker */}
                  <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg p-1">
                    <Calendar size={14} className="text-orange-500 ml-1 shrink-0" />
                    <input
                      type="date"
                      value={dateInput}
                      onChange={handleDateChange}
                      className="h-7 px-1.5 text-xs font-bold text-gray-800 bg-transparent border-0 outline-none cursor-pointer"
                    />
                    <span className="hidden sm:inline-block px-2 py-0.5 text-[11px] font-bold text-orange-700 bg-orange-100/80 rounded-md">
                      {dayName}, {formattedDate}
                    </span>
                  </div>

                  {/* Academic Day (hidden for BTECH where day is per-year) */}
                  {templateType !== "BTECH" && (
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
                  )}

                  {/* Academic Session for MEG */}
                  {templateType === "MEG" && (
                    <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2 h-9">
                      <span className="text-[11px] font-semibold text-gray-500">Session:</span>
                      <input
                        type="text"
                        placeholder="2026-27"
                        value={academicSession}
                        onChange={(e) => setAcademicSession(e.target.value)}
                        className="w-20 text-xs font-bold text-gray-800 bg-transparent border-0 outline-none"
                      />
                    </div>
                  )}

                  {/* Banner Title Settings */}
                  <button
                    type="button"
                    onClick={() => setShowTitleSettings(!showTitleSettings)}
                    className={`h-9 px-2.5 text-[11px] font-semibold rounded-lg border transition flex items-center gap-1 cursor-pointer ${
                      showTitleSettings
                        ? "bg-orange-50 border-orange-300 text-orange-700"
                        : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    <SlidersHorizontal size={12} />
                    <span>Header Settings</span>
                  </button>
                </div>

                {/* Right Quick Tools */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="h-9 px-2.5 text-[11px] font-semibold rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer flex items-center gap-1 active:scale-95"
                  >
                    <Sparkles size={12} />
                    <span>Load {deptMeta.label} Sample</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearTable}
                    className="h-9 px-2 text-[11px] font-medium rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 transition cursor-pointer flex items-center gap-1"
                  >
                    <RotateCcw size={12} />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Collapsible Header Title Settings */}
              {showTitleSettings && (
                <div className="pt-2 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-0.5">
                      Institute / College Title
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 text-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-0.5">
                      Subtitle / Department Banner Line
                    </label>
                    <input
                      type="text"
                      value={subTitle}
                      onChange={(e) => setSubTitle(e.target.value)}
                      className="w-full h-8 px-2.5 text-xs font-medium border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-orange-500 bg-gray-50/50 text-gray-800"
                    />
                  </div>
                </div>
              )}

              {/* Row 2: SLOTS & BREAKS RIBBON */}
              <div className="pt-2 border-t border-gray-100 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] text-gray-400 font-bold uppercase mr-0.5 flex items-center gap-1">
                      <Clock size={11} className="text-orange-500" /> Presets:
                    </span>
                    {currentPresets.map((p) => (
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
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer"
                    >
                      <Plus size={11} />
                      <span>Add Lecture</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddSlot("break")}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
                    >
                      <Coffee size={11} />
                      <span>Add Break</span>
                    </button>
                  </div>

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

                {showSlotsRibbon && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7 gap-2 pt-1">
                    {slotsConfig.map((slot, sIdx) => {
                      const isLecture = slot.type === "lecture";
                      return (
                        <div
                          key={slot.id}
                          className={`p-2 rounded-lg border text-xs transition relative space-y-1.5 ${
                            isLecture
                              ? "bg-orange-50/20 border-orange-200/80"
                              : "bg-amber-50/30 border-amber-200/80"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                                isLecture ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {isLecture ? "Lecture" : "Break"}
                            </span>

                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleMoveSlot(sIdx, -1)}
                                disabled={sIdx === 0}
                                className="w-4 h-4 rounded text-gray-400 hover:text-gray-700 disabled:opacity-20 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowLeft size={10} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveSlot(sIdx, 1)}
                                disabled={sIdx === slotsConfig.length - 1}
                                className="w-4 h-4 rounded text-gray-400 hover:text-gray-700 disabled:opacity-20 flex items-center justify-center cursor-pointer"
                              >
                                <ArrowRight size={10} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSlot(slot.id)}
                                className="w-4 h-4 rounded text-rose-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 size={10} />
                              </button>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={slot.title}
                            onChange={(e) => handleUpdateSlot(sIdx, "title", e.target.value)}
                            placeholder={isLecture ? "Slot 1" : "Lunch Break"}
                            className="w-full h-6 px-1.5 text-[11px] font-bold bg-white border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-gray-800"
                          />

                          <input
                            type="text"
                            value={slot.time}
                            onChange={(e) => handleUpdateSlot(sIdx, "time", e.target.value)}
                            placeholder="10:00 AM to 11:20 AM"
                            className="w-full h-6 px-1.5 text-[10px] font-medium bg-white border border-gray-200 rounded focus:outline-none focus:ring-1 focus:ring-orange-500 text-gray-700"
                          />

                          {isLecture && (
                            <div className="pt-0.5 space-y-1">
                              <button
                                type="button"
                                onClick={() => handleToggleMergeSlot(sIdx)}
                                className={`w-full py-0.5 px-1.5 rounded text-[9.5px] font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                                  slot.isMerged
                                    ? "bg-purple-600 text-white border-purple-700"
                                    : "bg-white text-gray-700 border-gray-200 hover:bg-purple-50 hover:text-purple-700"
                                }`}
                              >
                                {slot.isMerged ? <Unlink size={10} /> : <Link2 size={10} />}
                                <span>{slot.isMerged ? "Merged" : "Merge All"}</span>
                              </button>

                              {slot.isMerged && (
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) => handleUpdateSlot(sIdx, "mergedText", e.target.value)}
                                  placeholder="Activity / Common Session"
                                  className="w-full h-6 px-1.5 text-[10px] font-bold bg-purple-50 border border-purple-300 rounded text-purple-900"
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

            {/* 2. QUICK FACULTY BAR */}
            <div className="flex items-center gap-1.5 overflow-x-auto py-1.5 px-2.5 text-xs bg-orange-50/50 rounded-lg border border-orange-100 shadow-2xs">
              <span className="text-[10px] font-bold text-orange-800 shrink-0 flex items-center gap-1">
                <Sparkles size={11} className="text-orange-500" /> Quick Assign {deptMeta.label} Faculty:
              </span>
              {facultyList.slice(0, 12).map((facultyName) => (
                <button
                  key={facultyName}
                  type="button"
                  onClick={() => handleInsertFaculty(facultyName)}
                  className="shrink-0 px-2 py-0.5 text-[10.5px] font-semibold rounded-md bg-white hover:bg-orange-500 hover:text-white text-gray-700 border border-orange-200 shadow-2xs transition cursor-pointer"
                >
                  + {facultyName}
                </button>
              ))}
            </div>

            {/* 2B. DUPLICATE FACULTY IN SAME SLOT ALERT */}
            {facultyConflictInfo.conflicts.length > 0 && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-900 text-xs shadow-2xs">
                <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-extrabold text-rose-800">
                    Duplicate Faculty Lecture Detected ({facultyConflictInfo.conflicts.length}{" "}
                    {facultyConflictInfo.conflicts.length === 1 ? "Conflict" : "Conflicts"})
                  </div>
                  <p className="text-[11px] text-rose-700 font-medium">
                    Ek slot me ek faculty ka sirf ek hi lecture ho sakta hai. Kripya highlighted cells ko fix karein:
                  </p>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-semibold text-rose-800">
                    {facultyConflictInfo.conflicts.map((c, cIdx) => (
                      <li key={cIdx}>
                        <span className="font-black">{c.slotTitle}:</span> {c.facultyName} assigned in{" "}
                        {c.classes.join(" & ")}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* 2C. CELL MERGE CONTROLS BAR (Row Merge & Column Merge across all departments) */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2 shadow-2xs text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10.5px] font-bold shrink-0">
                  <Link2 size={11} />
                  <span>Cell Merge</span>
                </span>
                {activeMergeState.hasSelection ? (
                  <span className="text-[11px] font-semibold text-gray-700 truncate">
                    Selected: <strong className="text-gray-900">{activeMergeState.cellLabel}</strong>
                    {activeMergeState.isMerged && (
                      <span className="ml-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                        {activeMergeState.rowSpan}×{activeMergeState.colSpan}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-[11px] text-gray-400 font-medium">
                    Click any lecture cell below to merge rows or columns
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleActiveMergeRow}
                  disabled={!activeMergeState.canMergeRow}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition cursor-pointer"
                  title="Merge selected cell with the row below"
                >
                  <ArrowDown size={12} />
                  <span>Row Merge</span>
                </button>

                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={handleActiveMergeCol}
                  disabled={!activeMergeState.canMergeCol}
                  className="h-7 px-2.5 rounded-lg text-[11px] font-bold border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition cursor-pointer"
                  title="Merge selected cell with the column on the right"
                >
                  <ArrowRight size={12} />
                  <span>Column Merge</span>
                </button>

                {activeMergeState.isMerged && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleActiveUnmerge}
                    className="h-7 px-2.5 rounded-lg text-[11px] font-bold border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center gap-1 transition cursor-pointer"
                    title="Unmerge selected cell back to 1×1"
                  >
                    <Unlink size={12} />
                    <span>Unmerge</span>
                  </button>
                )}
              </div>
            </div>

            {/* ==================== 3A. MEG EDITOR GRID ==================== */}
            {templateType === "MEG" && (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      {/* Class Group Row */}
                      <tr className="bg-[#0A2246] text-white font-bold">
                        <th className="py-2 px-3 text-left border-r border-slate-600 w-36 bg-slate-100 text-slate-800">
                          Class Group
                        </th>
                        {megColumns.map((col, cIdx) => (
                          <th key={col.id} className="p-1 border-r border-slate-600 min-w-[155px]">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={col.classGroup}
                                onChange={(e) => handleUpdateMegColumn(cIdx, "classGroup", e.target.value)}
                                placeholder="e.g. MEG -1"
                                className="w-full h-7 px-2 text-xs font-bold text-center bg-white/10 text-white placeholder:text-white/50 rounded border border-white/20 outline-none focus:bg-white/20"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveMegColumn(col.id)}
                                className="p-1 text-rose-300 hover:text-rose-100 cursor-pointer shrink-0"
                                title="Remove Column"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>

                      {/* Details Row */}
                      <tr className="bg-[#EF7D00] text-white font-bold">
                        <th className="py-2 px-3 text-left border-r border-orange-300">Details (Course)</th>
                        {megColumns.map((col, cIdx) => (
                          <th key={col.id} className="p-1 border-r border-orange-300">
                            <input
                              type="text"
                              value={col.detailLabel}
                              onChange={(e) => handleUpdateMegColumn(cIdx, "detailLabel", e.target.value)}
                              placeholder="e.g. BBA-1"
                              className="w-full h-7 px-2 text-xs font-bold text-center bg-white/15 text-white placeholder:text-white/60 rounded border border-white/25 outline-none"
                            />
                          </th>
                        ))}
                      </tr>

                      {/* Strength Row */}
                      <tr className="bg-white border-b border-gray-200">
                        <th className="py-1.5 px-3 text-left font-bold text-gray-700 border-r border-gray-200 bg-slate-50">
                          Strength
                        </th>
                        {megColumns.map((col, cIdx) => (
                          <td key={col.id} className="p-1 border-r border-gray-200">
                            <input
                              type="number"
                              value={col.strength || ""}
                              onChange={(e) => handleUpdateMegColumn(cIdx, "strength", Number(e.target.value) || 0)}
                              placeholder="0"
                              className="w-full h-7 px-2 text-xs font-bold text-center text-gray-900 bg-gray-50 rounded border border-gray-200 outline-none focus:border-orange-500"
                            />
                          </td>
                        ))}
                      </tr>

                      {/* Level Row */}
                      <tr className="bg-white border-b-2 border-gray-300">
                        <th className="py-1.5 px-3 text-left font-bold text-gray-700 border-r border-gray-200 bg-slate-50">
                          Level
                        </th>
                        {megColumns.map((col, cIdx) => (
                          <td key={col.id} className="p-1 border-r border-gray-200">
                            <input
                              type="text"
                              value={col.level || ""}
                              onChange={(e) => handleUpdateMegColumn(cIdx, "level", e.target.value)}
                              placeholder="1A, 1B, 1C"
                              className="w-full h-7 px-2 text-xs font-semibold text-center text-gray-800 bg-gray-50 rounded border border-gray-200 outline-none focus:border-orange-500"
                            />
                          </td>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-200">
                      {slotsConfig.map((slot) => {
                        if (slot.type === "break") {
                          return (
                            <tr key={slot.id} className="bg-orange-600/90 text-white">
                              <td
                                colSpan={1 + megColumns.length}
                                className="py-2 px-4 text-center font-extrabold text-xs tracking-wider uppercase"
                              >
                                {slot.title} ({slot.time})
                              </td>
                            </tr>
                          );
                        }

                        if (slot.isMerged) {
                          return (
                            <tr key={slot.id} className="bg-purple-50/40">
                              <td className="py-2 px-3 font-bold bg-[#0A2246] text-white border-r border-gray-200 text-center">
                                <div>{slot.title}</div>
                                <div className="text-[10px] opacity-80">{slot.time}</div>
                              </td>
                              <td colSpan={megColumns.length} className="p-2 text-center">
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) =>
                                    handleUpdateSlot(
                                      slotsConfig.findIndex((s) => s.id === slot.id),
                                      "mergedText",
                                      e.target.value
                                    )
                                  }
                                  className="w-full max-w-md mx-auto h-8 px-3 text-xs font-bold text-center border border-purple-300 rounded-lg bg-white text-purple-900"
                                />
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={slot.id}>
                            <td className="py-2 px-3 font-bold bg-[#0A2246] text-white border-r border-gray-200 text-center">
                              <div>{slot.title}</div>
                              <div className="text-[10px] opacity-80">{slot.time}</div>
                            </td>
                            {megColumns.map((col, cIdx) => {
                              const spanInfo = megSpanMap?.[slot.id]?.[col.id] || {
                                isRendered: true,
                                rowSpan: 1,
                                colSpan: 1,
                              };
                              if (!spanInfo.isRendered) return null;

                              const cell = megCells?.[slot.id]?.[col.id] || { rawText: "" };
                              const rSpan = spanInfo.rowSpan || 1;
                              const cSpan = spanInfo.colSpan || 1;
                              const isCellMerged = rSpan > 1 || cSpan > 1;
                              const isSelectedCell =
                                activeCell?.mode === "MEG" &&
                                activeCell?.slotId === slot.id &&
                                activeCell?.colId === col.id;
                              const isConflict = facultyConflictInfo.conflictingCellKeys.has(`${slot.id}::col::${col.id}`);
                              const sIdxCurrent = slotsConfig.findIndex((s) => s.id === slot.id);
                              const canQuickRow =
                                sIdxCurrent + rSpan < slotsConfig.length &&
                                slotsConfig[sIdxCurrent + rSpan]?.type === "lecture" &&
                                !slotsConfig[sIdxCurrent + rSpan]?.isMerged;

                              return (
                                <td
                                  key={col.id}
                                  rowSpan={rSpan > 1 ? rSpan : undefined}
                                  colSpan={cSpan > 1 ? cSpan : undefined}
                                  className={`p-1.5 border-r border-gray-200 relative group/cell align-middle ${
                                    isConflict
                                      ? "bg-rose-50/80"
                                      : isCellMerged
                                      ? "bg-purple-50/40"
                                      : "bg-[#FAF6EF]/50"
                                  }`}
                                >
                                  <textarea
                                    rows={rSpan > 1 ? 3 : 2}
                                    value={cell.rawText || ""}
                                    onFocus={() => setActiveCell({ mode: "MEG", slotId: slot.id, colId: col.id })}
                                    onChange={(e) => handleUpdateMegCell(slot.id, col.id, e.target.value)}
                                    placeholder="Subject (Faculty)"
                                    className={`w-full px-2 py-1 text-xs font-semibold text-center rounded-lg outline-none resize-none ${
                                      isConflict
                                        ? "bg-rose-50 border-2 border-rose-500 text-rose-900"
                                        : isSelectedCell
                                        ? "bg-white border-2 border-orange-500 ring-1 ring-orange-200"
                                        : "bg-white border border-gray-200 focus:ring-1 focus:ring-orange-500"
                                    }`}
                                  />
                                  <div className="flex items-center justify-center gap-1 mt-1 flex-wrap">
                                    {canQuickRow && (
                                      <button
                                        type="button"
                                        onClick={() => adjustSlotGridSpan("MEG", sIdxCurrent, col.id, { rowDelta: 1 })}
                                        className="px-1.5 py-0.5 text-[9.5px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded border border-blue-200 cursor-pointer"
                                        title="Merge with lecture slot below"
                                      >
                                        + Row
                                      </button>
                                    )}
                                    {cIdx + cSpan < megColumns.length && (
                                      <button
                                        type="button"
                                        onClick={() => handleMegColSpan(slot.id, cIdx, 1)}
                                        className="px-1.5 py-0.5 text-[9.5px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded border border-indigo-200 cursor-pointer"
                                        title="Merge with column on right"
                                      >
                                        + Col
                                      </button>
                                    )}
                                    {isCellMerged && (
                                      <button
                                        type="button"
                                        onClick={() => adjustSlotGridSpan("MEG", sIdxCurrent, col.id, { reset: true })}
                                        className="px-1.5 py-0.5 text-[9.5px] font-bold bg-rose-50 text-rose-600 hover:bg-rose-100 rounded border border-rose-200 cursor-pointer"
                                      >
                                        Unmerge ({rSpan}×{cSpan})
                                      </button>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Footer Actions & Notes */}
                  <div className="p-3 bg-gray-50 border-t border-gray-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={handleAddMegColumn}
                        className="rounded-lg bg-[#0A2246] hover:bg-slate-800 text-white font-medium text-xs px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Add Batch / Course Column</span>
                      </button>

                      <div className="text-xs font-semibold text-gray-600">
                        Total Columns: <strong className="text-gray-900">{megColumns.length}</strong> | Total Strength:{" "}
                        <strong className="text-orange-600">{totalStrength}</strong>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-bold text-gray-500 uppercase mb-1">
                        Footer Notes (Shown in bottom navy bar — e.g. FTP / Guest Coordination)
                      </label>
                      <textarea
                        rows={2}
                        value={footerNotes}
                        onChange={(e) => setFooterNotes(e.target.value)}
                        placeholder="e.g. Kalyani Madam - FTP&#10;Rinki Madam 2ndSlot FTP... Pragya Madam (Co-ordinating with guest)"
                        className="w-full px-3 py-2 text-xs font-semibold border border-gray-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-orange-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 3B. B.TECH (SSEC) EDITOR GRID ==================== */}
            {templateType === "BTECH" && (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      {/* Year & Day Headers */}
                      <tr className="bg-[#15305B] text-white">
                        <th rowSpan={2} className="py-3 px-3 text-center font-black border-r border-slate-600 w-44">
                          TIME
                        </th>
                        {btechColumns.map((col, cIdx) => (
                          <th key={col.id} className="p-1.5 border-r border-slate-600 min-w-[200px]">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={col.yearLabel}
                                  onChange={(e) => handleUpdateBtechColumn(cIdx, "yearLabel", e.target.value)}
                                  placeholder="FIRST YEAR"
                                  className="flex-1 h-6 px-1.5 text-[11px] font-bold bg-white/15 text-white placeholder:text-white/50 rounded border border-white/25 outline-none text-center"
                                />
                                <input
                                  type="text"
                                  value={col.dayLabel}
                                  onChange={(e) => handleUpdateBtechColumn(cIdx, "dayLabel", e.target.value)}
                                  placeholder="Day: 63"
                                  className="w-20 h-6 px-1.5 text-[11px] font-bold bg-white/15 text-white placeholder:text-white/50 rounded border border-white/25 outline-none text-center"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRemoveBtechColumn(col.id)}
                                  className="p-1 text-rose-300 hover:text-rose-100 cursor-pointer"
                                  title="Remove Column"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </div>
                            </div>
                          </th>
                        ))}
                      </tr>

                      {/* Branch, Classroom & Theme Color Row */}
                      <tr className="bg-slate-100 border-b-2 border-gray-300">
                        {btechColumns.map((col, cIdx) => (
                          <th key={col.id} className="p-1.5 border-r border-gray-200">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={col.branchName}
                                  onChange={(e) => handleUpdateBtechColumn(cIdx, "branchName", e.target.value)}
                                  placeholder="CSE/IT"
                                  className="flex-1 h-7 px-2 text-xs font-bold text-gray-900 bg-white border border-gray-300 rounded text-center outline-none"
                                />
                                <select
                                  value={col.themeColor || "blue"}
                                  onChange={(e) => handleUpdateBtechColumn(cIdx, "themeColor", e.target.value)}
                                  className="h-7 px-1 text-[10px] font-bold bg-white border border-gray-300 rounded text-gray-700 outline-none"
                                  title="Column Color Theme"
                                >
                                  {Object.entries(BTECH_COLUMN_THEMES).map(([k, v]) => (
                                    <option key={k} value={k}>
                                      {v.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <input
                                type="text"
                                value={col.classroom}
                                onChange={(e) => handleUpdateBtechColumn(cIdx, "classroom", e.target.value)}
                                placeholder="Classroom: SF-07"
                                className="w-full h-6 px-2 text-[11px] font-semibold text-gray-700 bg-white border border-gray-200 rounded text-center outline-none"
                              />
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-200">
                      {slotsConfig.map((slot, sIdx) => {
                        if (slot.type === "break") {
                          return (
                            <tr key={slot.id} className="bg-[#FFF5CC]">
                              <td className="py-2 px-3 font-bold bg-[#15305B] text-white border-r border-gray-200 text-center">
                                {slot.time}
                              </td>
                              <td
                                colSpan={btechColumns.length}
                                className="py-2 px-4 text-center font-extrabold text-[#15305B]"
                              >
                                {slot.title}
                              </td>
                            </tr>
                          );
                        }

                        if (slot.isMerged) {
                          return (
                            <tr key={slot.id} className="bg-purple-50/40">
                              <td className="py-2 px-3 font-bold bg-[#15305B] text-white border-r border-gray-200 text-center">
                                {slot.time}
                              </td>
                              <td colSpan={btechColumns.length} className="p-2 text-center">
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) =>
                                    handleUpdateSlot(sIdx, "mergedText", e.target.value)
                                  }
                                  className="w-full max-w-md mx-auto h-8 px-3 text-xs font-bold text-center border border-purple-300 rounded-lg bg-white text-purple-900"
                                />
                              </td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={slot.id}>
                            <td className="py-2 px-3 font-bold bg-[#15305B] text-white border-r border-gray-200 text-center">
                              {slot.time}
                            </td>
                            {btechColumns.map((col, cIdx) => {
                              const spanInfo = btechSpanMap?.[slot.id]?.[col.id] || {
                                isRendered: true,
                                rowSpan: 1,
                                colSpan: 1,
                              };
                              if (!spanInfo.isRendered) return null;

                              const cell = btechCells?.[slot.id]?.[col.id] || { rawText: "" };
                              const rSpan = spanInfo.rowSpan || 1;
                              const cSpan = spanInfo.colSpan || 1;
                              const isCellMerged = rSpan > 1 || cSpan > 1;
                              const isSelectedCell =
                                activeCell?.mode === "BTECH" &&
                                activeCell?.slotId === slot.id &&
                                activeCell?.colId === col.id;
                              const theme = BTECH_COLUMN_THEMES[col.themeColor] || BTECH_COLUMN_THEMES.blue;
                              const isConflict = facultyConflictInfo.conflictingCellKeys.has(`${slot.id}::col::${col.id}`);

                              return (
                                <td
                                  key={col.id}
                                  rowSpan={rSpan > 1 ? rSpan : undefined}
                                  colSpan={cSpan > 1 ? cSpan : undefined}
                                  style={{ backgroundColor: isConflict ? "#FFF1F2" : theme.cellBg }}
                                  className="p-1.5 border-r border-gray-200 align-middle"
                                >
                                  <textarea
                                    rows={rSpan > 1 ? 3 : 2}
                                    value={cell.rawText || ""}
                                    onFocus={() => setActiveCell({ mode: "BTECH", slotId: slot.id, colId: col.id })}
                                    onChange={(e) => handleUpdateBtechCell(slot.id, col.id, e.target.value)}
                                    placeholder="Subject (Faculty)"
                                    className={`w-full px-2 py-1 text-xs font-semibold text-center rounded-lg outline-none resize-none ${
                                      isConflict
                                        ? "bg-rose-50 border-2 border-rose-500 text-rose-900"
                                        : isSelectedCell
                                        ? "bg-white border-2 border-orange-500 ring-1 ring-orange-200"
                                        : "bg-white/90 border border-gray-200 focus:ring-1 focus:ring-orange-500"
                                    }`}
                                  />
                                  <div className="flex items-center justify-center gap-1 mt-1 flex-wrap">
                                    {sIdx + rSpan < slotsConfig.length &&
                                      slotsConfig[sIdx + rSpan]?.type === "lecture" &&
                                      !slotsConfig[sIdx + rSpan]?.isMerged && (
                                        <button
                                          type="button"
                                          onClick={() => handleBtechRowSpan(sIdx, col.id, 1)}
                                          className="px-1.5 py-0.5 text-[9.5px] font-bold bg-blue-50 text-blue-700 hover:bg-blue-100 rounded border border-blue-200 cursor-pointer"
                                          title="Merge with next lecture slot below"
                                        >
                                          + Row
                                        </button>
                                      )}
                                    {cIdx + cSpan < btechColumns.length && (
                                      <button
                                        type="button"
                                        onClick={() => adjustSlotGridSpan("BTECH", sIdx, col.id, { colDelta: 1 })}
                                        className="px-1.5 py-0.5 text-[9.5px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded border border-indigo-200 cursor-pointer"
                                        title="Merge with branch column on right"
                                      >
                                        + Col
                                      </button>
                                    )}
                                    {isCellMerged && (
                                      <button
                                        type="button"
                                        onClick={() => adjustSlotGridSpan("BTECH", sIdx, col.id, { reset: true })}
                                        className="px-1.5 py-0.5 text-[9.5px] font-bold bg-rose-50 text-rose-600 hover:bg-rose-100 rounded border border-rose-200 cursor-pointer"
                                      >
                                        Unmerge ({rSpan}×{cSpan})
                                      </button>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <div className="p-3 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleAddBtechColumn}
                      className="rounded-lg bg-[#15305B] hover:bg-slate-800 text-white font-medium text-xs px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Add Branch / Year Column</span>
                    </button>

                    <div className="text-xs font-semibold text-gray-600">
                      Branch Columns: <strong className="text-gray-900">{btechColumns.length}</strong> | Lecture Slots:{" "}
                      <strong className="text-gray-900">
                        {slotsConfig.filter((s) => s.type === "lecture").length}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== 3C. BEG & ITEG ROW-ORIENTED EDITOR GRID ==================== */}
            {(templateType === "ITEG" || templateType === "BEG") && (
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/90 text-slate-700 font-bold border-b border-gray-200 text-center uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-2 w-10 border-r border-gray-200">#</th>
                      <th className="py-2.5 px-2.5 w-32 border-r border-gray-200">
                        {templateType === "BEG" ? "Class" : "Classes / Lab"}
                      </th>
                      {templateType === "BEG" ? (
                        <>
                          <th className="py-2.5 px-2.5 w-44 border-r border-gray-200">Net Strength Label</th>
                          <th className="py-2.5 px-2 w-20 border-r border-gray-200">Total</th>
                          <th className="py-2.5 px-2.5 w-48 border-r border-gray-200">Level Wise</th>
                        </>
                      ) : (
                        <>
                          <th className="py-2.5 px-2.5 w-44 border-r border-gray-200">Groups Name</th>
                          <th className="py-2.5 px-2 w-20 border-r border-gray-200">Strength</th>
                        </>
                      )}

                      {slotsConfig.map((slot) => {
                        const isLecture = slot.type === "lecture";
                        return (
                          <th
                            key={slot.id}
                            className={`py-2 px-2 border-r border-gray-200 ${
                              isLecture
                                ? slot.isMerged
                                  ? "min-w-[220px] bg-purple-50/70 text-purple-900"
                                  : "min-w-[200px] text-slate-800"
                                : "w-14 min-w-[56px] max-w-[60px] bg-amber-50/80 text-amber-950"
                            }`}
                          >
                            {isLecture ? (
                              <div className="leading-tight">
                                <div>{slot.title}</div>
                                <span className="block text-[9px] font-medium text-gray-500">{slot.time}</span>
                              </div>
                            ) : (
                              <div className="leading-tight flex flex-col items-center">
                                <span className="text-[9.5px] font-bold text-amber-900 uppercase">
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
                        className={`hover:bg-orange-50/30 transition-colors ${
                          idx % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                        }`}
                      >
                        <td className="py-2 px-2 text-center font-bold text-gray-500 border-r border-gray-200 bg-gray-50/50 text-[11px]">
                          {row.sNo || idx + 1}
                        </td>

                        <td className="p-0 border-r border-gray-200">
                          <input
                            type="text"
                            placeholder={templateType === "BEG" ? "BEG -1" : "ITEG Lab 1"}
                            data-cell={`${idx}-className`}
                            list="rooms-list"
                            value={row.className || ""}
                            onChange={(e) => handleCellChange(idx, "className", e.target.value)}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, "className")}
                            className="w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none focus:bg-orange-50/50 text-gray-800"
                          />
                        </td>

                        {templateType === "BEG" ? (
                          <>
                            <td className="p-0 border-r border-gray-200">
                              <input
                                type="text"
                                placeholder="(BT-45/ Micro-10)=55"
                                value={row.netStrengthText || ""}
                                onChange={(e) => handleCellChange(idx, "netStrengthText", e.target.value)}
                                className="w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none focus:bg-orange-50/50 text-gray-800"
                              />
                            </td>
                            <td className="p-0 border-r border-gray-200">
                              <input
                                type="number"
                                placeholder="0"
                                value={row.strength || ""}
                                onChange={(e) => handleCellChange(idx, "strength", Number(e.target.value) || 0)}
                                className="w-full h-9 px-1.5 text-xs font-bold text-center bg-transparent border-0 outline-none text-gray-900"
                              />
                            </td>
                            <td className="p-1.5 border-r border-gray-200">
                              <div className="space-y-1">
                                {(row.levelBreakdown || []).map((lvl, lIdx) => (
                                  <div key={lIdx} className="flex items-center gap-1">
                                    <input
                                      type="text"
                                      value={lvl.label || ""}
                                      onChange={(e) => handleBegUpdateLevelItem(idx, lIdx, e.target.value)}
                                      placeholder="e.g. 1A-59"
                                      className="flex-1 h-6 px-1.5 text-[11px] font-bold bg-blue-50/50 border border-blue-200 rounded outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleBegRemoveLevelItem(idx, lIdx)}
                                      className="text-rose-400 hover:text-rose-600 cursor-pointer"
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleBegAddLevelItem(idx)}
                                  className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                                >
                                  + Add Level
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="p-0 border-r border-gray-200">
                              <input
                                type="text"
                                placeholder="e.g. ITEG 1A"
                                data-cell={`${idx}-groupName`}
                                list="groups-list"
                                value={row.groupName || ""}
                                onChange={(e) => handleCellChange(idx, "groupName", e.target.value)}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "groupName")}
                                className="w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none focus:bg-orange-50/50 text-gray-800"
                              />
                            </td>
                            <td className="p-0 border-r border-gray-200">
                              <input
                                type="number"
                                placeholder="0"
                                data-cell={`${idx}-strength`}
                                value={row.strength || ""}
                                onChange={(e) => handleCellChange(idx, "strength", Number(e.target.value) || 0)}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, "strength")}
                                className="w-full h-9 px-1.5 text-xs font-bold text-center bg-transparent border-0 outline-none text-gray-900"
                              />
                            </td>
                          </>
                        )}

                        {slotsConfig.map((slot, sIdx) => {
                          const spanData = slotSpanMaps[slot.id]?.[idx] || {
                            isRendered: true,
                            rowSpan: 1,
                            colSpan: 1,
                          };
                          if (!spanData.isRendered) return null;

                          if (slot.type === "break") {
                            return (
                              <td
                                key={slot.id}
                                rowSpan={spanData.rowSpan}
                                className="w-14 min-w-[56px] max-w-[60px] p-0 border-r border-gray-200 bg-amber-50/40 text-center align-middle"
                              >
                                <div className="flex flex-col items-center justify-center gap-2 py-4">
                                  <div className="[writing-mode:vertical-lr] rotate-180 font-black text-[11px] text-amber-900 uppercase tracking-widest">
                                    {slot.title}
                                  </div>
                                </div>
                              </td>
                            );
                          }

                          if (slot.isMerged) {
                            return (
                              <td
                                key={slot.id}
                                rowSpan={spanData.rowSpan}
                                className="p-2 border-r border-gray-200 bg-purple-50/30 text-center align-middle"
                              >
                                <input
                                  type="text"
                                  value={slot.mergedText || ""}
                                  onChange={(e) =>
                                    handleUpdateSlot(
                                      slotsConfig.findIndex((s) => s.id === slot.id),
                                      "mergedText",
                                      e.target.value
                                    )
                                  }
                                  placeholder="Activity / Common Session"
                                  className="w-full text-center font-bold text-xs text-purple-900 border border-purple-200 rounded px-2 py-1.5 bg-white"
                                />
                              </td>
                            );
                          }

                          const slotValue =
                            row.slots?.[slot.id]?.rawText ||
                            (slot.id === "slot_1"
                              ? row.slot1?.rawText || ""
                              : slot.id === "slot_2"
                              ? row.slot2?.rawText || ""
                              : slot.id === "slot_3"
                              ? row.slot3?.rawText || ""
                              : "");

                          const rSpan = spanData.rowSpan || 1;
                          const cSpan = spanData.colSpan || 1;
                          const isCellMerged = rSpan > 1 || cSpan > 1;
                          const isSelectedCell =
                            activeCell?.rowIdx === idx && activeCell?.slotId === slot.id;
                          const isRowConflict = facultyConflictInfo.conflictingCellKeys.has(`${slot.id}::row::${idx}`);

                          if (isCellMerged) {
                            return (
                              <td
                                key={slot.id}
                                rowSpan={rSpan > 1 ? rSpan : undefined}
                                colSpan={cSpan > 1 ? cSpan : undefined}
                                className={`p-1 border-r border-gray-200 align-middle ${
                                  isRowConflict ? "bg-rose-50/70" : "bg-purple-50/20"
                                }`}
                              >
                                <div
                                  className={`p-1.5 rounded-lg border bg-white space-y-1 ${
                                    isRowConflict
                                      ? "border-2 border-rose-500"
                                      : isSelectedCell
                                      ? "border-2 border-orange-500 ring-1 ring-orange-200"
                                      : "border-purple-200"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-1">
                                    <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 rounded">
                                      Merged ({rSpan > 1 ? `${rSpan}R` : ""}{rSpan > 1 && cSpan > 1 ? "×" : ""}{cSpan > 1 ? `${cSpan}C` : ""})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleUnmergeRow(idx, slot.id)}
                                      className="text-[9px] font-bold text-rose-500 hover:underline cursor-pointer"
                                    >
                                      Unmerge
                                    </button>
                                  </div>
                                  <input
                                    type="text"
                                    value={slotValue}
                                    onFocus={() => setActiveCell({ mode: templateType, rowIdx: idx, slotId: slot.id })}
                                    onChange={(e) => handleSlotChange(idx, slot.id, e.target.value)}
                                    className="w-full text-xs font-semibold text-gray-800 border-0 outline-none px-1.5 py-1 bg-purple-50/30 rounded"
                                  />
                                </div>
                              </td>
                            );
                          }

                          const nextColSlot = slotsConfig[sIdx + 1];
                          const canQuickCol =
                            Boolean(nextColSlot) &&
                            nextColSlot.type === "lecture" &&
                            !nextColSlot.isMerged;

                          return (
                            <td key={slot.id} className="p-0 border-r border-gray-200 relative group/cell">
                              <input
                                type="text"
                                placeholder={templateType === "BEG" ? "Anil Sir- Biotech" : "Tuple (Saheer Sir)"}
                                data-cell={`${idx}-${slot.id}`}
                                list="subjects-list"
                                value={slotValue}
                                onFocus={() => setActiveCell({ mode: templateType, rowIdx: idx, slotId: slot.id })}
                                onChange={(e) => handleSlotChange(idx, slot.id, e.target.value)}
                                onKeyDown={(e) => handleCellKeyDown(e, idx, slot.id)}
                                className={`w-full h-9 px-2.5 text-xs font-semibold bg-transparent border-0 outline-none ${
                                  isRowConflict
                                    ? "bg-rose-50/80 ring-2 ring-inset ring-rose-500 text-rose-900"
                                    : isSelectedCell
                                    ? "bg-orange-50/60 ring-2 ring-inset ring-orange-500 text-gray-800"
                                    : "text-gray-800"
                                }`}
                              />
                              <div className="absolute right-1 top-1 hidden group-hover/cell:flex items-center gap-0.5">
                                {idx < rows.length - 1 && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => adjustRowClassSpan(idx, slot.id, { rowDelta: 1 })}
                                    className="flex items-center gap-0.5 px-1 py-0.5 text-[9px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded cursor-pointer"
                                    title="Row Merge (Down)"
                                  >
                                    <ArrowDown size={9} />
                                    <span>Row</span>
                                  </button>
                                )}
                                {canQuickCol && (
                                  <button
                                    type="button"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => adjustRowClassSpan(idx, slot.id, { colDelta: 1 })}
                                    className="flex items-center gap-0.5 px-1 py-0.5 text-[9px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded cursor-pointer"
                                    title="Column Merge (Right)"
                                  >
                                    <ArrowRight size={9} />
                                    <span>Col</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}

                        <td className="py-1 px-1.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, -1)}
                              disabled={idx === 0}
                              className="w-6 h-6 rounded-md hover:bg-orange-50 text-gray-400 hover:text-orange-600 disabled:opacity-20 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveRow(idx, 1)}
                              disabled={idx === rows.length - 1}
                              className="w-6 h-6 rounded-md hover:bg-orange-50 text-gray-400 hover:text-orange-600 disabled:opacity-20 flex items-center justify-center cursor-pointer"
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(idx)}
                              className="w-6 h-6 rounded-md hover:bg-rose-100/70 text-gray-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Datalists */}
                <datalist id="rooms-list">
                  {commonRooms.map((r, i) => <option key={i} value={r} />)}
                </datalist>
                <datalist id="groups-list">
                  {commonGroups.map((g, i) => <option key={i} value={g} />)}
                </datalist>
                <datalist id="subjects-list">
                  {commonSubjects.map((s, i) => <option key={i} value={s} />)}
                </datalist>

                {/* BEG Spare Faculty / Footer Bar Input */}
                {templateType === "BEG" && (
                  <div className="px-3 py-2.5 bg-blue-50/40 border-t border-blue-100 flex items-center gap-2">
                    <span className="text-[11px] font-bold text-blue-800 shrink-0">Footer Note:</span>
                    <input
                      type="text"
                      value={footerNotes}
                      onChange={(e) => setFooterNotes(e.target.value)}
                      placeholder="Spare Faculty - None"
                      className="flex-1 h-8 px-2.5 text-xs font-semibold bg-white border border-blue-200 rounded-lg outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                )}

                {/* Table Footer */}
                <div className="flex items-center justify-between p-2.5 sm:p-3 bg-gray-50/80 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={handleAddRow}
                    className="rounded-lg bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs px-3 py-1.5 inline-flex items-center gap-1 shadow-2xs cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Add Row</span>
                  </button>

                  <div className="flex items-center gap-3 text-xs font-semibold text-gray-600">
                    <span>
                      Total Classes: <strong className="text-gray-900">{rows.length}</strong>
                    </span>
                    <span className="text-gray-300">|</span>
                    <span>
                      Total Students: <strong className="text-orange-600">{totalStrength}</strong>
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <ScheduleErrorModal
        errorInfo={errorPopup}
        onClose={() => setErrorPopup(null)}
        onViewExisting={(existingId) => {
          setErrorPopup(null);
          navigate(`/daily-schedule/edit/${existingId}`);
        }}
      />
    </>
  );
};

export default DailyScheduleEditor;
