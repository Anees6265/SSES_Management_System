import React, {
  useRef,
  useState,
  useMemo,
  useEffect,
  useCallback,
  useId,
  forwardRef,
  useImperativeHandle,
} from "react";
import html2canvas from "html2canvas";
import { toast } from "react-toastify";
import {
  Download,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Edit3,
} from "lucide-react";
import ssismLogo from "../../../assets/images/logo-ssism.png";
import megLogo from "../../../assets/images/meg-logo.png";
import begLogo from "../../../assets/images/beg-logo.png";
import itegScheduleBannerHd from "../../../assets/images/iteg-schedule-banner-hd.png";
import {
  detectScheduleTemplateType,
  DEPARTMENT_META,
  BTECH_COLUMN_THEMES,
} from "./scheduleTemplates";

/**
 * Helper to render slot text with faculty name in bold parenthesis
 * e.g. "Tuple (Saheer Sir )" -> "Tuple " + <strong>(Saheer Sir )</strong>
 */
export const renderSlotContent = (slot, options = {}) => {
  const { stackLines = false } = options;
  if (!slot) return <span className="text-gray-400 italic inline-block align-middle">-</span>;

  let textToParse = "";

  if (typeof slot === "string") {
    textToParse = slot.trim();
  } else if (slot.rawText && slot.rawText.trim()) {
    textToParse = slot.rawText.trim();
  } else if (slot.subject || slot.faculty) {
    const facultyPart = slot.faculty ? ` (${slot.faculty})` : "";
    textToParse = `${slot.subject || ""}${facultyPart}`.trim();
  }

  if (!textToParse) return <span className="text-gray-400 italic inline-block align-middle">-</span>;

  // Match subject and (faculty / teacher)
  const match = textToParse.match(/^(.*?)(?:\s*(\([^)]+\)))?$/);
  if (match && match[2]) {
    const subject = match[1].trim();
    const faculty = match[2].trim();
    if (stackLines) {
      return (
        <span className="leading-snug inline-block align-middle text-center">
          {subject && <span className="block text-gray-900 font-medium">{subject}</span>}
          <strong className="block font-bold text-black">{faculty}</strong>
        </span>
      );
    }
    return (
      <span className="leading-tight inline-block align-middle" style={{ verticalAlign: "middle" }}>
        {subject && <span className="text-gray-900 font-normal">{subject} </span>}
        <strong className="font-bold text-black">{faculty}</strong>
      </span>
    );
  }

  return (
    <span className="text-gray-900 font-medium inline-block align-middle" style={{ verticalAlign: "middle" }}>
      {textToParse}
    </span>
  );
};

const ScheduleTemplateView = forwardRef(({
  schedule,
  onEdit,
  allowExport = true,
  hideToolbar = false,
  showExportHint = true,
  onExportSuccess,
}, ref) => {
  const reactUid = useId();
  const cardDomId = useMemo(
    () => `printable-schedule-card-${String(schedule?._id || reactUid).replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [schedule?._id, reactUid]
  );
  const scheduleCardRef = useRef(null);
  const stageRef = useRef(null);
  const exportActionsRef = useRef({
    exportPNG: async () => false,
    copyImage: async () => false,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fitToScreen, setFitToScreen] = useState(true);
  const [manualZoom, setManualZoom] = useState(1);
  const [stageWidth, setStageWidth] = useState(1200);
  const [cardHeight, setCardHeight] = useState(0);

  useImperativeHandle(
    ref,
    () => ({
      exportPNG: () => exportActionsRef.current.exportPNG(),
      copyImage: () => exportActionsRef.current.copyImage(),
    }),
    []
  );

  if (!schedule) {
    return (
      <div className="p-8 text-center text-gray-500">
        No schedule data to display.
      </div>
    );
  }

  const templateType = detectScheduleTemplateType(schedule);
  const deptMeta = DEPARTMENT_META[templateType] || DEPARTMENT_META.ITEG;

  const {
    title = "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR",
    subTitle = "",
    academicSession = "2026-27",
    formattedDate = "19-11-2026",
    dayName = "Thursday",
    dayNumber = "",
    monthYear = "November 2026",
    slotsConfig: propSlotsConfig,
    slot1Time = "10:00 AM to 11:20 AM",
    break1Time = "11:20 AM to 12:00 PM",
    break1Label = "Lunch Break",
    slot2Time = "12:00 PM to 01:30 PM",
    break2Time = "1:30 PM to 1:50 PM",
    break2Label = "Tea break",
    slot3Time = "01:50 PM to 03:30 PM",
    rows = [],
    megColumns = [],
    megCells = {},
    btechColumns = [],
    btechCells = {},
    footerNotes = "",
    totalStrength = 0,
  } = schedule;

  // Dynamic slots configuration with fallback for legacy schedules and guaranteed break titles
  const slotsConfig = useMemo(() => {
    const baseList =
      Array.isArray(propSlotsConfig) && propSlotsConfig.length > 0
        ? propSlotsConfig
        : [
            { id: "slot_1", type: "lecture", title: "Slot 1", time: slot1Time },
            { id: "break_1", type: "break", title: break1Label || "Lunch Break", time: break1Time },
            { id: "slot_2", type: "lecture", title: "Slot 2", time: slot2Time },
            { id: "break_2", type: "break", title: break2Label || "Tea break", time: break2Time },
            { id: "slot_3", type: "lecture", title: "Slot 3", time: slot3Time },
          ];

    let breakCount = 0;
    return baseList.map((slot) => {
      if (slot.type === "break") {
        breakCount++;
        let resolvedTitle = (slot.title || slot.label || "").trim();
        if (!resolvedTitle) {
          if (breakCount === 1 || slot.id === "break_1" || slot.id?.endsWith("_1")) {
            resolvedTitle = break1Label || "Lunch Break";
          } else {
            resolvedTitle = break2Label || "Tea break";
          }
        }
        return { ...slot, title: resolvedTitle };
      }
      return slot;
    });
  }, [propSlotsConfig, slot1Time, break1Time, break1Label, slot2Time, break2Time, break2Label, slot3Time]);

  // Header subtitle format for ITEG
  const headerSubtitle = `${monthYear}, Date ${formattedDate} (${dayName})${
    dayNumber ? ` (${dayNumber.startsWith("Day") ? dayNumber : `Day ${dayNumber}`})` : ""
  }`;

  // Calculate template width depending on templateType
  const contentWidth = useMemo(() => {
    if (templateType === "MEG") {
      return Math.max(1220, 145 + megColumns.length * 165);
    }
    if (templateType === "BEG") {
      const dynamicColsWidth = slotsConfig.reduce(
        (acc, s) => acc + (s.type === "break" ? 130 : 250),
        0
      );
      return Math.max(1280, 105 + 180 + 110 + dynamicColsWidth);
    }
    if (templateType === "BTECH") {
      return Math.max(1150, 175 + btechColumns.length * 245);
    }
    const fixedColsWidth = 55 + 135 + 185 + 80;
    const dynamicColsWidth = slotsConfig.reduce(
      (acc, s) => acc + (s.type === "break" ? 110 : 290),
      0
    );
    return Math.max(1540, fixedColsWidth + dynamicColsWidth);
  }, [templateType, slotsConfig, megColumns.length, btechColumns.length]);

  // Measure preview stage width & card height for clean auto-fit scaling
  const measureSizes = useCallback(() => {
    if (stageRef.current) {
      const avail = Math.max(300, stageRef.current.clientWidth - 32);
      setStageWidth(avail);
    }
    if (scheduleCardRef.current) {
      setCardHeight(scheduleCardRef.current.offsetHeight || 0);
    }
  }, []);

  useEffect(() => {
    measureSizes();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measureSizes) : null;
    if (ro && stageRef.current) ro.observe(stageRef.current);
    if (ro && scheduleCardRef.current) ro.observe(scheduleCardRef.current);
    window.addEventListener("resize", measureSizes);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measureSizes);
    };
  }, [measureSizes, schedule, templateType, slotsConfig]);

  const effectiveScale = useMemo(() => {
    if (fitToScreen) {
      return Math.min(1, Math.max(0.35, stageWidth / contentWidth));
    }
    return manualZoom;
  }, [fitToScreen, stageWidth, contentWidth, manualZoom]);

  // ITEG vertical span maps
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

  // MEG grouped headers
  const megClassGroups = useMemo(() => {
    const groups = [];
    megColumns.forEach((col) => {
      const label = col.classGroup || "Group";
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.colSpan += 1;
      } else {
        groups.push({ label, colSpan: 1 });
      }
    });
    return groups;
  }, [megColumns]);

  // B.Tech grouped year headers
  const btechYearGroups = useMemo(() => {
    const groups = [];
    btechColumns.forEach((col) => {
      const key = `${col.yearLabel || ""}__${col.dayLabel || ""}`;
      const last = groups[groups.length - 1];
      if (last && last.key === key) {
        last.colSpan += 1;
      } else {
        groups.push({
          key,
          yearLabel: col.yearLabel || "YEAR",
          dayLabel: col.dayLabel || "",
          themeColor: col.themeColor || "blue",
          colSpan: 1,
        });
      }
    });
    return groups;
  }, [btechColumns]);

  // B.Tech vertical cell span map
  const btechSpanMap = useMemo(() => {
    const map = {};
    btechColumns.forEach((col) => {
      const colSpans = Array(slotsConfig.length)
        .fill(null)
        .map(() => ({ isRendered: true, rowSpan: 1 }));

      for (let i = 0; i < slotsConfig.length; i++) {
        const slot = slotsConfig[i];
        if (!colSpans[i].isRendered) continue;
        if (slot.type === "break" || slot.isMerged) continue;

        const cell = btechCells?.[slot.id]?.[col.id];
        const requestedSpan = Math.max(1, Number(cell?.rowSpan) || 1);
        if (requestedSpan > 1) {
          let allowedSpan = 1;
          for (let j = 1; j < requestedSpan; j++) {
            const nextSlot = slotsConfig[i + j];
            if (!nextSlot || nextSlot.type === "break" || nextSlot.isMerged) break;
            allowedSpan++;
            colSpans[i + j].isRendered = false;
          }
          colSpans[i].rowSpan = allowedSpan;
        }
      }
      map[col.id] = colSpans;
    });
    return map;
  }, [btechColumns, slotsConfig, btechCells]);

  // BEG total sub-rows count across all class rows
  const begTotalSubRows = useMemo(() => {
    return rows.reduce((sum, r) => sum + Math.max(1, r.levelBreakdown?.length || 0), 0);
  }, [rows]);

  // Capture PNG helper shared by Download & Copy
  const captureScheduleCanvas = async () => {
    const cardEl = scheduleCardRef.current;
    const targetWidth = contentWidth;
    const targetHeight = cardEl.scrollHeight || cardEl.offsetHeight;

    // Ensure embedded logos finish decoding before html2canvas snapshots the node
    const imgs = Array.from(cardEl.querySelectorAll("img"));
    await Promise.all(
      imgs.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete) {
              resolve();
              return;
            }
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          })
      )
    );

    // Neutralize Tailwind Preflight's global `img { display: block }` on html2canvas's
    // offscreen 1x1 FontMetrics probe <img> so baseline/vertical centering isn't shifted downward.
    const fixStyle = document.createElement("style");
    fixStyle.id = "html2canvas-fontmetrics-fix";
    fixStyle.textContent = `
      body > div > img[width="1"][height="1"] {
        display: inline !important;
      }
    `;
    document.head.appendChild(fixStyle);

    try {
      return await html2canvas(cardEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: targetWidth,
        height: targetHeight,
        windowWidth: targetWidth,
        onclone: (clonedDoc) => {
          const clonedCard = clonedDoc.getElementById(cardDomId);
          if (!clonedCard) return;

          const offscreenHost = clonedCard.closest("[data-offscreen-export-host='true']");
          if (offscreenHost) {
            offscreenHost.style.opacity = "1";
            offscreenHost.style.zIndex = "1";
          }

          if (clonedCard.parentElement) {
            clonedCard.parentElement.style.transform = "none";
            clonedCard.parentElement.style.transition = "none";
            if (clonedCard.parentElement.parentElement) {
              clonedCard.parentElement.parentElement.style.width = `${targetWidth}px`;
              clonedCard.parentElement.parentElement.style.height = "auto";
            }
          }

          clonedCard.style.width = `${targetWidth}px`;
          clonedCard.style.minWidth = `${targetWidth}px`;
          clonedCard.style.maxWidth = `${targetWidth}px`;
          clonedCard.style.margin = "0";
          clonedCard.style.transform = "none";

          // Ensure logos keep natural aspect ratio in html2canvas (which ignores object-fit: contain)
          const clonedImgs = clonedCard.querySelectorAll("img[data-preserve-aspect='true']");
          clonedImgs.forEach((imgEl) => {
            if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
              const renderedHeight = imgEl.getBoundingClientRect().height || imgEl.offsetHeight || 56;
              const proportionalWidth = Math.round((renderedHeight * imgEl.naturalWidth) / imgEl.naturalHeight);
              imgEl.style.height = `${renderedHeight}px`;
              imgEl.style.width = `${proportionalWidth}px`;
              imgEl.style.maxWidth = "none";
              imgEl.style.objectFit = "fill";
            }
          });

          const allCells = clonedCard.querySelectorAll("thead th, tbody td");
          allCells.forEach((cell) => {
            cell.style.verticalAlign = "middle";
            cell.style.boxSizing = "border-box";
          });

          if (templateType === "ITEG") {
            const clonedRows = clonedCard.querySelectorAll("tbody tr");
            clonedRows.forEach((tr) => {
              tr.style.backgroundColor = "transparent";
              tr.style.background = "none";
            });

            const spannedCells = clonedCard.querySelectorAll("tbody td[rowspan]");
            spannedCells.forEach((td) => {
              td.style.backgroundColor = "#ffffff";
              td.style.verticalAlign = "middle";
              td.style.textAlign = "center";
              td.style.color = "#000000";

              const breakTitle = td.getAttribute("data-break-title");
              if (breakTitle) {
                const div = td.querySelector("div");
                if (div) {
                  div.innerText = breakTitle;
                  div.style.color = "#000000";
                  div.style.fontWeight = "900";
                  div.style.fontSize = "15px";
                  div.style.textAlign = "center";
                  div.style.display = "block";
                }
              }
            });
          }
        },
      });
    } finally {
      fixStyle.remove();
    }
  };

  const isSchedulePublished = schedule?.status === "published";
  const canExportSchedule = allowExport && isSchedulePublished;

  // 1. Export as High-Resolution PNG Image
  const handleExportPNG = async () => {
    if (!scheduleCardRef.current) return false;
    if (!canExportSchedule) {
      toast.error("Please publish the schedule before downloading.");
      return false;
    }
    const prevFit = fitToScreen;
    const prevZoom = manualZoom;
    try {
      setIsExporting(true);
      toast.info("Generating high-resolution schedule image...", { autoClose: 1500 });

      setFitToScreen(false);
      setManualZoom(1);
      await new Promise((r) => setTimeout(r, 120));

      const canvas = await captureScheduleCanvas();
      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const safeDate = formattedDate.replace(/[\/\\]/g, "-");
      link.download = `${templateType}_Schedule_${safeDate}_${dayName}.png`;
      link.href = image;
      link.click();

      toast.success("Schedule image downloaded successfully!");
      onExportSuccess?.("download");
      return true;
    } catch (error) {
      console.error("Export PNG error:", error);
      toast.error("Failed to export image. Please try again.");
      return false;
    } finally {
      setFitToScreen(prevFit);
      setManualZoom(prevZoom);
      setIsExporting(false);
    }
  };

  // 2. Copy Image to Clipboard
  const handleCopyImage = async () => {
    if (!scheduleCardRef.current) return false;
    if (!canExportSchedule) {
      toast.error("Please publish the schedule before copying.");
      return false;
    }
    const prevFit = fitToScreen;
    const prevZoom = manualZoom;
    try {
      setIsExporting(true);
      toast.info("Preparing schedule image for clipboard...", { autoClose: 1200 });

      setFitToScreen(false);
      setManualZoom(1);
      await new Promise((r) => setTimeout(r, 120));

      const canvas = await captureScheduleCanvas();

      const didCopy = await new Promise((resolve) => {
        canvas.toBlob(async (blob) => {
          if (!blob) {
            toast.error("Failed to copy image");
            resolve(false);
            return;
          }
          try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
            setCopied(true);
            toast.success("Schedule copied to clipboard! You can paste in WhatsApp or Docs.");
            onExportSuccess?.("copy");
            setTimeout(() => setCopied(false), 3000);
            resolve(true);
          } catch (err) {
            console.error("Clipboard write error:", err);
            toast.error("Direct clipboard copy not supported in this browser. Downloading PNG instead.");
            const fallbackOk = await handleExportPNG();
            resolve(fallbackOk);
          }
        });
      });
      return didCopy;
    } catch (error) {
      console.error("Copy error:", error);
      toast.error("Failed to copy image");
      return false;
    } finally {
      setFitToScreen(prevFit);
      setManualZoom(prevZoom);
      setIsExporting(false);
    }
  };

  exportActionsRef.current.exportPNG = handleExportPNG;
  exportActionsRef.current.copyImage = handleCopyImage;

  // Computed summary stats for bottom bar
  const computedStrength = useMemo(() => {
    if (totalStrength) return totalStrength;
    if (templateType === "MEG") {
      return megColumns.reduce((sum, c) => sum + (Number(c.strength) || 0), 0);
    }
    return rows.reduce((sum, r) => sum + (Number(r.strength) || 0), 0);
  }, [totalStrength, templateType, megColumns, rows]);

  const computedUnitCount =
    templateType === "MEG"
      ? megColumns.length
      : templateType === "BTECH"
      ? btechColumns.length
      : rows.length;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Action Toolbar */}
      {!hideToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-slate-200/80 shadow-2xs">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${deptMeta.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${deptMeta.dotClass}`} />
              {schedule.department || deptMeta.label}
            </span>

            {canExportSchedule ? (
              <>
                <div className="h-4 w-px bg-slate-200 hidden sm:block" />

                <button
                  type="button"
                  onClick={handleExportPNG}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-orange-500 hover:bg-orange-600 text-white shadow-2xs transition disabled:opacity-50 cursor-pointer active:scale-95"
                  title="Download high-resolution PNG image"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExporting ? "Preparing..." : "Download"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition disabled:opacity-50 cursor-pointer active:scale-95"
                  title="Copy image to clipboard for WhatsApp or Docs"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied!" : "Copy Image"}</span>
                </button>
              </>
            ) : showExportHint ? (
              <span className="text-[11px] font-medium text-slate-500">
                Publish schedule to Download or Copy from the schedule list
              </span>
            ) : null}
          </div>

          {/* Zoom / Fit Controls & Edit */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl p-1">
              <button
                type="button"
                onClick={() => {
                  setFitToScreen(false);
                  setManualZoom((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))));
                }}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>

              <span className="text-[11px] font-bold text-slate-700 px-1.5 min-w-[44px] text-center">
                {Math.round(effectiveScale * 100)}%
              </span>

              <button
                type="button"
                onClick={() => {
                  setFitToScreen(false);
                  setManualZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))));
                }}
                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setFitToScreen((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  fitToScreen
                    ? "bg-orange-500 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
                title="Fit timetable to screen width"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Fit</span>
              </button>
            </div>

            {onEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-slate-900 hover:bg-black text-white transition cursor-pointer shadow-2xs active:scale-95"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Schedule</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Preview Stage Container (Auto-centered & fitted with zero blank overflow) */}
      <div
        ref={stageRef}
        className="w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-100/70 p-3 sm:p-5"
      >
        <div
          style={{
            width: `${Math.round(contentWidth * (isExporting ? 1 : effectiveScale))}px`,
            height: !isExporting && cardHeight ? `${Math.round(cardHeight * effectiveScale)}px` : "auto",
            margin: "0 auto",
            position: "relative",
          }}
        >
          <div
            style={{
              width: `${contentWidth}px`,
              transform: isExporting ? "none" : `scale(${effectiveScale})`,
              transformOrigin: "top left",
              transition: isExporting ? "none" : "transform 0.15s ease-out",
            }}
          >
            {/* ================= TEMPLATE 1: MEG ================= */}
            {templateType === "MEG" && (
              <div
                ref={scheduleCardRef}
                id={cardDomId}
                className="bg-white border-2 border-[#0A2246] shadow-lg font-sans select-none text-black relative"
                style={{
                  fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                  width: `${contentWidth}px`,
                  minWidth: `${contentWidth}px`,
                  maxWidth: `${contentWidth}px`,
                }}
              >
                {/* MEG Top 3-Panel Header */}
                <div className="grid grid-cols-12 border-b-2 border-[#0A2246] bg-white">
                  {/* Left: SSISM Educational Society */}
                  <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-3 border-r border-slate-300 bg-white">
                    <img
                      src={ssismLogo}
                      alt="SSISM Logo"
                      data-preserve-aspect="true"
                      className="h-16 w-auto shrink-0 block"
                    />
                    <div className="text-left leading-tight">
                      <div className="text-[15.5px] font-black text-slate-900 tracking-wide">SANT SINGAJI</div>
                      <div className="text-[15.5px] font-black text-slate-900 tracking-wide">EDUCATIONAL</div>
                      <div className="text-[15.5px] font-black text-slate-900 tracking-wide">SOCIETY</div>
                    </div>
                  </div>

                  {/* Center: Dark Navy + Orange Date Strip */}
                  <div className="col-span-6 flex flex-col">
                    <div className="bg-[#0A2246] text-center px-4 py-2.5 flex-1 flex flex-col justify-center">
                      <div className="text-white font-black text-[21px] tracking-wide leading-tight">
                        {title || "Sant Singaji Institute of Science and Management"}
                      </div>
                      <div className="text-[#FBBF24] font-extrabold text-[16.5px] tracking-wide mt-0.5">
                        {subTitle || "Management Excellence Group (MEG)"}
                      </div>
                    </div>
                    <div className="bg-[#EF7D00] text-center px-4 py-1.5 border-t border-white/20">
                      <div className="text-white font-extrabold text-[14.5px] leading-snug">
                        Academic Session {academicSession || "2026-27"}
                      </div>
                      <div className="text-white font-bold text-[14.5px] leading-snug">
                        Date: {formattedDate} &nbsp;|&nbsp; {dayName}
                        {dayNumber ? `  |  ${dayNumber}` : ""}
                      </div>
                    </div>
                  </div>

                  {/* Right: MEG SSISM */}
                  <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-3 border-l border-slate-300 bg-white">
                    <img
                      src={megLogo}
                      alt="MEG Logo"
                      data-preserve-aspect="true"
                      className="h-14 w-auto shrink-0 block"
                    />
                    <div className="text-left leading-none">
                      <div className="text-[24px] font-black text-slate-900 tracking-tight">MEG</div>
                      <div className="text-[24px] font-black text-slate-900 tracking-tight mt-0.5">SSISM</div>
                    </div>
                  </div>
                </div>

                {/* MEG Grid Table */}
                <table className="w-full border-collapse text-[14px]" style={{ tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "145px" }} />
                    {megColumns.map((col) => (
                      <col key={col.id} />
                    ))}
                  </colgroup>

                  <thead>
                    <tr>
                      <th className="border border-slate-400 bg-white text-slate-900 font-bold py-1.5 px-2 text-center">
                        Class
                      </th>
                      {megClassGroups.map((grp, idx) => (
                        <th
                          key={`${grp.label}-${idx}`}
                          colSpan={grp.colSpan}
                          className="border border-slate-400 bg-[#0A2246] text-white font-extrabold py-1.5 px-2 text-center text-[14.5px] tracking-wide"
                        >
                          {grp.label}
                        </th>
                      ))}
                    </tr>

                    <tr>
                      <th className="border border-slate-400 bg-[#EF7D00] text-white font-extrabold py-1.5 px-2 text-center">
                        Details
                      </th>
                      {megColumns.map((col) => (
                        <th
                          key={col.id}
                          className="border border-slate-400 bg-[#EF7D00] text-white font-bold py-1.5 px-2 text-center"
                        >
                          {col.detailLabel || "-"}
                        </th>
                      ))}
                    </tr>

                    <tr>
                      <th className="border border-slate-400 bg-white text-slate-800 font-semibold py-1 px-2 text-center">
                        Strength
                      </th>
                      {megColumns.map((col) => (
                        <th
                          key={col.id}
                          className="border border-slate-400 bg-white text-slate-900 font-bold py-1 px-2 text-center"
                        >
                          {col.strength || 0}
                        </th>
                      ))}
                    </tr>

                    <tr>
                      <th className="border border-slate-400 bg-white text-slate-800 font-semibold py-1 px-2 text-center">
                        Level
                      </th>
                      {megColumns.map((col) => (
                        <th
                          key={col.id}
                          className="border border-slate-400 bg-white text-slate-900 font-semibold py-1 px-2 text-center"
                        >
                          {col.level || "-"}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {slotsConfig.map((slot) => {
                      if (slot.type === "break") {
                        return (
                          <tr key={slot.id}>
                            <td
                              colSpan={1 + Math.max(1, megColumns.length)}
                              className="border border-slate-400 bg-[#EA580C] text-white font-black text-center py-1.5 px-3 text-[14.5px] tracking-wider uppercase"
                            >
                              {slot.title} ({slot.time})
                            </td>
                          </tr>
                        );
                      }

                      if (slot.isMerged) {
                        return (
                          <tr key={slot.id}>
                            <td className="border border-slate-400 bg-[#0A2246] text-white font-extrabold text-center py-2.5 px-2 leading-tight">
                              <div className="text-[14px]">{slot.title}</div>
                              <div className="text-[12.5px] font-bold mt-0.5">{slot.time}</div>
                            </td>
                            <td
                              colSpan={Math.max(1, megColumns.length)}
                              className="border border-slate-400 bg-[#FAF6EF] text-center py-2.5 px-3 font-semibold"
                            >
                              {renderSlotContent({ rawText: slot.mergedText || slot.title }, { stackLines: true })}
                            </td>
                          </tr>
                        );
                      }

                      let skipCols = 0;
                      return (
                        <tr key={slot.id}>
                          <td className="border border-slate-400 bg-[#0A2246] text-white font-extrabold text-center py-2.5 px-2 leading-tight">
                            <div className="text-[14px]">{slot.title}</div>
                            <div className="text-[12.5px] font-bold mt-0.5">{slot.time}</div>
                          </td>
                          {megColumns.map((col, cIdx) => {
                            if (skipCols > 0) {
                              skipCols--;
                              return null;
                            }
                            const cell = megCells?.[slot.id]?.[col.id] || {};
                            const span = Math.min(Math.max(1, Number(cell.colSpan) || 1), megColumns.length - cIdx);
                            if (span > 1) skipCols = span - 1;

                            return (
                              <td
                                key={col.id}
                                colSpan={span > 1 ? span : undefined}
                                className="border border-slate-400 bg-[#FAF6EF] text-center py-2.5 px-2 align-middle"
                              >
                                {renderSlotContent(cell, { stackLines: true })}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {footerNotes && (
                  <div className="bg-[#0A2246] text-white text-center font-bold text-[14px] px-4 py-2 border-t border-slate-400 whitespace-pre-line leading-relaxed">
                    {footerNotes}
                  </div>
                )}
              </div>
            )}

            {/* ================= TEMPLATE 2: BEG ================= */}
            {templateType === "BEG" && (
              <div
                ref={scheduleCardRef}
                id={cardDomId}
                className="bg-white border-2 border-[#3B66C4] shadow-lg font-sans select-none text-black relative"
                style={{
                  fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                  width: `${contentWidth}px`,
                  minWidth: `${contentWidth}px`,
                  maxWidth: `${contentWidth}px`,
                }}
              >
                {/* BEG Top 3-Panel Header */}
                <div className="grid grid-cols-12 border-b-2 border-[#3B66C4] bg-white">
                  <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-2.5 border-r border-[#3B66C4] bg-white">
                    <img
                      src={begLogo}
                      alt="BEG Logo"
                      data-preserve-aspect="true"
                      className="h-14 w-auto shrink-0 block"
                    />
                    <div className="text-left leading-none">
                      <div className="text-[24px] font-black text-slate-900 tracking-wider">BEG</div>
                      <div className="text-[22px] font-black text-slate-900 tracking-wider mt-1">SSISM</div>
                    </div>
                  </div>

                  <div className="col-span-6 flex flex-col bg-[#6C95E8] text-white text-center">
                    <div className="py-1.5 px-4 font-black text-[24px] tracking-widest border-b border-white/60 uppercase">
                      SCHEDULE
                    </div>
                    <div className="py-1.5 px-4 font-extrabold text-[17px] tracking-wide border-b border-white/60 uppercase">
                      {title || "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT"}
                    </div>
                    <div className="py-1.5 px-4 font-extrabold text-[15px] tracking-wide uppercase">
                      DATE - {formattedDate}, {String(monthYear || "").split(" ")[0]?.toUpperCase()},{dayName?.toUpperCase()}{" "}
                      {dayNumber ? dayNumber.toUpperCase() : ""}
                    </div>
                  </div>

                  <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-2.5 border-l border-[#3B66C4] bg-white">
                    <img
                      src={ssismLogo}
                      alt="SSISM Logo"
                      data-preserve-aspect="true"
                      className="h-16 w-auto shrink-0 block"
                    />
                    <div className="text-left leading-tight">
                      <div className="text-[14.5px] font-black text-slate-900 tracking-wide">SANT SINGAJI</div>
                      <div className="text-[14.5px] font-black text-slate-900 tracking-wide">EDUCATIONAL</div>
                      <div className="text-[14.5px] font-black text-slate-900 tracking-wide">SOCIETY</div>
                    </div>
                  </div>
                </div>

                {/* BEG Table Grid */}
                <table className="w-full border-collapse text-[14px]" style={{ tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "105px" }} />
                    <col style={{ width: "180px" }} />
                    <col style={{ width: "110px" }} />
                    {slotsConfig.map((slot) => (
                      <col key={slot.id} style={{ width: slot.type === "break" ? "130px" : "250px" }} />
                    ))}
                  </colgroup>

                  <thead>
                    <tr className="bg-[#6C95E8] text-white font-extrabold text-center">
                      <th className="border border-slate-700 py-2 px-2 uppercase">CLASS</th>
                      <th className="border border-slate-700 py-2 px-2 uppercase">NET STRENGTH</th>
                      <th className="border border-slate-700 py-2 px-2 uppercase">LEVEL WISE</th>
                      {slotsConfig.map((slot) =>
                        slot.type === "break" ? (
                          <th key={slot.id} className="border border-slate-700 py-2 px-2 bg-[#6C95E8]" />
                        ) : (
                          <th key={slot.id} className="border border-slate-700 py-2 px-2 uppercase text-[13.5px]">
                            {slot.title} ({slot.time})
                          </th>
                        )
                      )}
                    </tr>
                  </thead>

                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={3 + slotsConfig.length} className="border border-slate-700 py-8 text-center text-gray-500 italic">
                          No classes scheduled for this date.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, rIdx) => {
                        const levels =
                          Array.isArray(row.levelBreakdown) && row.levelBreakdown.length > 0
                            ? row.levelBreakdown
                            : [{ label: row.groupName || "-", strength: row.strength || 0 }];
                        const subCount = levels.length;

                        return levels.map((lvl, subIdx) => (
                          <tr key={`${rIdx}-${subIdx}`} className="h-[40px]">
                            {subIdx === 0 && (
                              <>
                                <td
                                  rowSpan={subCount}
                                  className="border border-slate-700 bg-[#9AB8F5] text-black font-extrabold text-center px-2 py-2 align-middle text-[14.5px]"
                                >
                                  {row.className || "-"}
                                </td>
                                <td
                                  rowSpan={subCount}
                                  className="border border-slate-700 bg-white text-black font-bold text-center px-2 py-2 align-middle"
                                >
                                  {row.netStrengthText || row.strength || 0}
                                </td>
                              </>
                            )}

                            <td className="border border-slate-700 bg-white text-black font-bold text-center px-2 py-1.5 align-middle">
                              {lvl.label || "-"}
                            </td>

                            {slotsConfig.map((slot) => {
                              if (slot.type === "break") {
                                if (rIdx === 0 && subIdx === 0) {
                                  return (
                                    <td
                                      key={slot.id}
                                      rowSpan={begTotalSubRows}
                                      className="border border-slate-700 bg-[#6C95E8] text-white font-extrabold text-center px-2 py-3 align-middle text-[14px] leading-snug"
                                    >
                                      <div className="uppercase">{slot.title}</div>
                                      <div className="mt-1">{slot.time}</div>
                                    </td>
                                  );
                                }
                                return null;
                              }

                              if (slot.isMerged) {
                                if (rIdx === 0 && subIdx === 0) {
                                  return (
                                    <td
                                      key={slot.id}
                                      rowSpan={begTotalSubRows}
                                      className="border border-slate-700 bg-white text-black font-bold text-center px-3 py-2 align-middle"
                                    >
                                      {renderSlotContent({ rawText: slot.mergedText || slot.title })}
                                    </td>
                                  );
                                }
                                return null;
                              }

                              if (subIdx === 0) {
                                const slotData = row.slots?.[slot.id] || row[slot.id];
                                return (
                                  <td
                                    key={slot.id}
                                    rowSpan={subCount}
                                    className="border border-slate-700 bg-white text-black font-bold text-center px-3 py-2 align-middle"
                                  >
                                    {renderSlotContent(slotData)}
                                  </td>
                                );
                              }
                              return null;
                            })}
                          </tr>
                        ));
                      })
                    )}
                  </tbody>
                </table>

                <div className="bg-[#6C95E8] text-white font-extrabold text-center text-[15px] py-2 px-4 border-t border-slate-700">
                  {footerNotes || "Spare Faculty - None"}
                </div>
              </div>
            )}

            {/* ================= TEMPLATE 3: B.TECH (SSEC) ================= */}
            {templateType === "BTECH" && (
              <div
                ref={scheduleCardRef}
                id={cardDomId}
                className="bg-white border-2 border-[#15305B] shadow-lg font-sans select-none text-black relative"
                style={{
                  fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                  width: `${contentWidth}px`,
                  minWidth: `${contentWidth}px`,
                  maxWidth: `${contentWidth}px`,
                }}
              >
                <div className="w-full text-center">
                  <div className="bg-[#15305B] text-white font-black text-[24px] tracking-wider py-2.5 px-4 uppercase border-b border-slate-400">
                    {title || "SANT SINGAJI ENGINEERING COLLEGE"}
                  </div>
                  <div className="bg-[#DCEAF7] text-[#15305B] font-black text-[19px] tracking-wide py-1.5 px-4 uppercase border-b border-slate-400">
                    {subTitle || "B.TECH COMBINED TIME TABLE"}
                  </div>
                  <div className="grid grid-cols-12 border-b border-slate-500 text-[15px] font-bold">
                    <div className="col-span-7 bg-[#EFF6FC] text-[#15305B] py-1.5 px-4 text-center border-r border-slate-400">
                      DATE: {formattedDate.replace(/-/g, "/")}
                    </div>
                    <div className="col-span-5 bg-[#FFF5CC] text-[#15305B] py-1.5 px-4 text-center">
                      {dayName}
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse text-[14px]" style={{ tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "175px" }} />
                    {btechColumns.map((col) => (
                      <col key={col.id} />
                    ))}
                  </colgroup>

                  <thead>
                    <tr>
                      <th
                        rowSpan={2}
                        className="border border-slate-500 bg-[#15305B] text-white font-black text-[16.5px] tracking-wider py-3 px-2 text-center align-middle uppercase"
                      >
                        TIME
                      </th>
                      {btechYearGroups.map((grp, idx) => {
                        const theme = BTECH_COLUMN_THEMES[grp.themeColor] || BTECH_COLUMN_THEMES.blue;
                        return (
                          <th
                            key={grp.key + idx}
                            colSpan={grp.colSpan}
                            style={{ backgroundColor: theme.yearHeaderBg }}
                            className="border border-slate-500 text-white font-black text-[15.5px] py-2 px-3 text-center tracking-wide"
                          >
                            {grp.yearLabel}
                            {grp.dayLabel ? ` (${grp.dayLabel})` : ""}
                          </th>
                        );
                      })}
                    </tr>

                    <tr>
                      {btechColumns.map((col) => {
                        const theme = BTECH_COLUMN_THEMES[col.themeColor] || BTECH_COLUMN_THEMES.blue;
                        return (
                          <th
                            key={col.id}
                            style={{ backgroundColor: theme.headerBg }}
                            className="border border-slate-500 text-[#15305B] py-2 px-2 text-center leading-tight"
                          >
                            <div className="font-black text-[15px]">{col.branchName || "-"}</div>
                            {col.classroom && (
                              <div className="font-bold text-[13.5px] mt-0.5">
                                (Classroom: {col.classroom})
                              </div>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody>
                    {slotsConfig.map((slot, sIdx) => {
                      if (slot.type === "break") {
                        return (
                          <tr key={slot.id}>
                            <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2 px-2 text-[13.5px]">
                              {slot.time}
                            </td>
                            <td
                              colSpan={Math.max(1, btechColumns.length)}
                              className="border border-slate-500 bg-[#FFF5CC] text-[#15305B] font-extrabold text-center py-2 px-3 text-[14.5px]"
                            >
                              {slot.title}
                            </td>
                          </tr>
                        );
                      }

                      if (slot.isMerged) {
                        return (
                          <tr key={slot.id}>
                            <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2.5 px-2 text-[13.5px]">
                              {slot.time}
                            </td>
                            <td
                              colSpan={Math.max(1, btechColumns.length)}
                              className="border border-slate-500 bg-white text-center py-2.5 px-3 font-semibold"
                            >
                              {renderSlotContent({ rawText: slot.mergedText || slot.title }, { stackLines: true })}
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr key={slot.id}>
                          <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2.5 px-2 text-[13.5px]">
                            {slot.time}
                          </td>
                          {btechColumns.map((col) => {
                            const spanInfo = btechSpanMap[col.id]?.[sIdx] || { isRendered: true, rowSpan: 1 };
                            if (!spanInfo.isRendered) return null;

                            const cell = btechCells?.[slot.id]?.[col.id] || {};
                            const theme = BTECH_COLUMN_THEMES[col.themeColor] || BTECH_COLUMN_THEMES.blue;

                            return (
                              <td
                                key={col.id}
                                rowSpan={spanInfo.rowSpan > 1 ? spanInfo.rowSpan : undefined}
                                style={{ backgroundColor: theme.cellBg }}
                                className="border border-slate-500 text-center py-2 px-2 align-middle"
                              >
                                {renderSlotContent(cell, { stackLines: true })}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {footerNotes && (
                  <div className="bg-[#15305B] text-white text-center font-bold text-[13.5px] py-1.5 px-4 border-t border-slate-500">
                    {footerNotes}
                  </div>
                )}
              </div>
            )}

            {/* ================= TEMPLATE 4: ITEG (DEFAULT STANDARD) ================= */}
            {templateType === "ITEG" && (
              <div
                ref={scheduleCardRef}
                id={cardDomId}
                className="bg-white border border-black shadow-lg font-sans select-none text-black relative"
                style={{
                  fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                  width: `${contentWidth}px`,
                  minWidth: `${contentWidth}px`,
                  maxWidth: `${contentWidth}px`,
                }}
              >
                <div className="w-full bg-white overflow-hidden border-b border-black">
                  <img
                    src={itegScheduleBannerHd}
                    alt="SSISM & ITEG Official Schedule Banner"
                    className="w-full h-auto block select-none"
                    style={{ width: "100%", height: "auto", display: "block" }}
                  />
                </div>

                <div
                  id="schedule-header-titles"
                  className="w-full bg-white text-center select-none"
                  style={{
                    width: `${contentWidth}px`,
                    minWidth: `${contentWidth}px`,
                    maxWidth: `${contentWidth}px`,
                    backgroundColor: "#ffffff",
                  }}
                >
                  <div
                    id="schedule-college-title-row"
                    className="w-full text-center font-black tracking-wider uppercase text-black border-b border-black select-none"
                    style={{
                      fontSize: "16.5px",
                      fontWeight: 900,
                      letterSpacing: "0.04em",
                      lineHeight: "1.2",
                      paddingTop: "8px",
                      paddingBottom: "8px",
                      paddingLeft: "16px",
                      paddingRight: "16px",
                      color: "#000000",
                      backgroundColor: "#ffffff",
                      margin: 0,
                      boxSizing: "border-box",
                      textAlign: "center",
                    }}
                  >
                    {title}
                  </div>

                  <div
                    id="schedule-date-subtitle-row"
                    className="w-full text-center font-bold tracking-wide text-black select-none"
                    style={{
                      fontSize: "14px",
                      fontWeight: 700,
                      letterSpacing: "0.02em",
                      lineHeight: "1.2",
                      paddingTop: "6px",
                      paddingBottom: "7px",
                      paddingLeft: "16px",
                      paddingRight: "16px",
                      color: "#000000",
                      backgroundColor: "#ffffff",
                      margin: 0,
                      boxSizing: "border-box",
                      textAlign: "center",
                    }}
                  >
                    {headerSubtitle}
                  </div>
                </div>

                <div className="w-full">
                  <table
                    className="w-full border-collapse text-[13.5px] border-b border-black"
                    style={{
                      tableLayout: "fixed",
                      width: `${contentWidth}px`,
                      minWidth: `${contentWidth}px`,
                      maxWidth: `${contentWidth}px`,
                    }}
                  >
                    <colgroup>
                      <col style={{ width: "55px" }} />
                      <col style={{ width: "135px" }} />
                      <col style={{ width: "185px" }} />
                      <col style={{ width: "80px" }} />
                      {slotsConfig.map((slot) => (
                        <col key={slot.id} style={{ width: slot.type === "break" ? "110px" : "290px" }} />
                      ))}
                    </colgroup>

                    <thead>
                      <tr className="bg-[#FCE9D8] text-black font-bold text-center border-b border-black h-[42px]">
                        <th className="border border-black px-1 py-1.5 text-center font-bold text-[13px] bg-[#FCE9D8] align-middle">
                          S.No.
                        </th>
                        <th className="border border-black px-1.5 py-1.5 text-center font-bold text-[13.5px] bg-[#FCE9D8] align-middle">
                          Classes
                        </th>
                        <th className="border border-black px-1.5 py-1.5 text-center font-bold text-[13.5px] bg-[#FCE9D8] align-middle">
                          Groups Name
                        </th>
                        <th className="border border-black px-1 py-1.5 text-center font-bold text-[13px] bg-[#FCE9D8] align-middle">
                          Strength
                        </th>
                        {slotsConfig.map((slot) => (
                          <th
                            key={slot.id}
                            className={`border border-black px-2 py-1.5 text-center font-bold bg-[#FCE9D8] align-middle ${
                              slot.type === "break" ? "text-[13px]" : "text-[13.5px]"
                            }`}
                          >
                            {slot.type === "break" ? slot.time || slot.title : `${slot.title} - ${slot.time}`}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody>
                      {rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4 + slotsConfig.length}
                            className="border border-black py-8 text-center text-gray-500 italic bg-white"
                          >
                            No classes scheduled for this date.
                          </td>
                        </tr>
                      ) : (
                        rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className="hover:bg-orange-50/20 transition-colors h-[40px]"
                            style={{ backgroundColor: "transparent" }}
                          >
                            <td className="border border-black text-center font-medium text-black px-1 py-1 bg-white align-middle">
                              {row.sNo || idx + 1}
                            </td>
                            <td className="border border-black text-center font-medium text-black px-1.5 py-1 bg-white align-middle">
                              {row.className || "-"}
                            </td>
                            <td className="border border-black text-center font-medium text-black px-1.5 py-1 bg-white align-middle">
                              {row.groupName || "-"}
                            </td>
                            <td className="border border-black text-center font-bold text-black px-1 py-1 bg-white align-middle">
                              {row.strength || 0}
                            </td>

                            {slotsConfig.map((slot) => {
                              const spanData = slotSpanMaps[slot.id]?.[idx] || { isRendered: true, rowSpan: 1 };
                              if (!spanData.isRendered) return null;

                              if (slot.type === "break") {
                                const breakText =
                                  slot.title ||
                                  (slot.id?.includes("2") || slot.time?.includes("1:30") || slot.time?.includes("2:")
                                    ? break2Label || "Tea break"
                                    : break1Label || "Lunch Break");

                                return (
                                  <td
                                    key={slot.id}
                                    rowSpan={spanData.rowSpan}
                                    data-break-title={breakText}
                                    className="border border-black text-center font-black text-black align-middle bg-white px-1 text-[15px] tracking-wide"
                                  >
                                    <div className="py-2 text-center font-black text-black text-[15px] tracking-wide">
                                      {breakText}
                                    </div>
                                  </td>
                                );
                              }

                              if (slot.isMerged) {
                                return (
                                  <td
                                    key={slot.id}
                                    rowSpan={spanData.rowSpan}
                                    className="border border-black text-center font-bold text-black align-middle bg-white px-2.5 py-2 text-[14px] leading-snug"
                                  >
                                    <div className="max-w-[280px] mx-auto py-1">
                                      {renderSlotContent({ rawText: slot.mergedText || slot.title })}
                                    </div>
                                  </td>
                                );
                              }

                              const slotData =
                                row.slots?.[slot.id] ||
                                (slot.id === "slot_1"
                                  ? row.slot1
                                  : slot.id === "slot_2"
                                  ? row.slot2
                                  : slot.id === "slot_3"
                                  ? row.slot3
                                  : row[slot.id]);

                              return (
                                <td
                                  key={slot.id}
                                  rowSpan={spanData.rowSpan > 1 ? spanData.rowSpan : undefined}
                                  className={`border border-black text-left px-2.5 py-1.5 text-[13.5px] leading-snug bg-white align-middle ${
                                    spanData.rowSpan > 1 ? "text-center font-bold bg-[#fafafa]" : ""
                                  }`}
                                  style={{
                                    verticalAlign: "middle",
                                    backgroundColor: spanData.rowSpan > 1 ? "#fafafa" : "#ffffff",
                                  }}
                                >
                                  {renderSlotContent(slotData)}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="w-full h-[26px] bg-[#EF5523]" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Clean Summary Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl px-4 py-2.5 text-xs text-slate-600 shadow-2xs">
        <div className="flex items-center gap-3 flex-wrap">
          <span>
            Department: <strong className="text-slate-900">{schedule.department || deptMeta.label}</strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            {templateType === "BTECH" ? "Branches" : "Classes/Batches"}:{" "}
            <strong className="text-slate-900">{computedUnitCount}</strong>
          </span>
          {templateType !== "BTECH" && (
            <>
              <span className="text-slate-300">|</span>
              <span>
                Total Student Strength: <strong className="text-orange-600">{computedStrength}</strong>
              </span>
            </>
          )}
        </div>
        <div className="text-[11px] text-slate-400 font-medium">
          Official {deptMeta.label} Timetable Preview
        </div>
      </div>
    </div>
  );
});

ScheduleTemplateView.displayName = "ScheduleTemplateView";

export default ScheduleTemplateView;
