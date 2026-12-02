import React, { useRef, useState, useMemo } from "react";
import html2canvas from "html2canvas";
import * as XLSX from "xlsx";
import { toast } from "react-toastify";
import {
  Download,
  Printer,
  Copy,
  FileSpreadsheet,
  Check,
  Share2,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import ssismLogo from "../../../assets/images/logo-ssism.png";
import itegLogo from "../../../assets/images/iteg-logo.png";
import itegScheduleBannerHd from "../../../assets/images/iteg-schedule-banner-hd.png";

/**
 * Helper to render slot text with faculty name in bold parenthesis
 * e.g. "Tuple (Saheer Sir )" -> "Tuple " + <strong>(Saheer Sir )</strong>
 */
export const renderSlotContent = (slot) => {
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

const ScheduleTemplateView = ({ schedule, onEdit, isPreviewModal = false }) => {
  const scheduleCardRef = useRef(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  if (!schedule) {
    return (
      <div className="p-8 text-center text-gray-500">
        No schedule data to display.
      </div>
    );
  }

  const {
    title = "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR",
    formattedDate = "19-11-2026",
    dayName = "Thursday",
    dayNumber = "Day 68",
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
    totalStrength = 0,
  } = schedule;

  // Dynamic slots configuration with fallback for legacy schedules and guaranteed break titles
  const slotsConfig = useMemo(() => {
    const baseList = (Array.isArray(propSlotsConfig) && propSlotsConfig.length > 0)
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
        return {
          ...slot,
          title: resolvedTitle,
        };
      }
      return slot;
    });
  }, [propSlotsConfig, slot1Time, break1Time, break1Label, slot2Time, break2Time, break2Label, slot3Time]);

  // Header subtitle format: "November 2026, Date 19-11-2026 (Thursday) (Day 68)"
  const headerSubtitle = `${monthYear}, Date ${formattedDate} (${dayName})${
    dayNumber ? ` (${dayNumber.startsWith("Day") ? dayNumber : `Day ${dayNumber}`})` : ""
  }`;

  // Calculate wide widescreen content width (eliminating boxy "dibba" look while keeping 100% full-width alignment)
  const contentWidth = useMemo(() => {
    const fixedColsWidth = 55 + 135 + 185 + 80; // S.No(55), Classes(135), Groups(185), Strength(80) = 455px
    const dynamicColsWidth = slotsConfig.reduce(
      (acc, s) => acc + (s.type === "break" ? 110 : 290),
      0
    );
    return Math.max(1540, fixedColsWidth + dynamicColsWidth);
  }, [slotsConfig]);

  // Pre-calculate vertical span information for each slot to support custom & full merged rows
  const slotSpanMaps = useMemo(() => {
    const map = {};
    slotsConfig.forEach((slot) => {
      const spanInfo = Array(rows.length)
        .fill(null)
        .map(() => ({ isRendered: true, rowSpan: 1 }));

      if (slot.type === "break" || slot.isMerged) {
        // Entire slot spans all rows vertically
        if (rows.length > 0) {
          spanInfo[0] = { isRendered: true, rowSpan: rows.length };
          for (let i = 1; i < rows.length; i++) {
            spanInfo[i] = { isRendered: false, rowSpan: 1 };
          }
        }
      } else {
        // Check individual cell rowSpan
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

  // 1. Export as High-Resolution PNG Image (scale 2.5)
  const handleExportPNG = async () => {
    if (!scheduleCardRef.current) return;
    try {
      setIsExporting(true);
      toast.info("Generating high-resolution schedule image...", { autoClose: 1500 });

      // Reset zoom temporarily during capture
      const currentZoom = zoomLevel;
      setZoomLevel(1);

      // Short delay to ensure DOM render at 1x
      await new Promise((r) => setTimeout(r, 100));

      const cardEl = scheduleCardRef.current;
      const targetWidth = contentWidth;
      const targetHeight = cardEl.scrollHeight || cardEl.offsetHeight;

      const canvas = await html2canvas(cardEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: targetWidth,
        height: targetHeight,
        windowWidth: targetWidth,
        onclone: (clonedDoc) => {
          const clonedCard = clonedDoc.getElementById("printable-schedule-card");
          if (!clonedCard) return;

          // Force exact width on cloned element so there is zero extra space
          clonedCard.style.width = `${targetWidth}px`;
          clonedCard.style.minWidth = `${targetWidth}px`;
          clonedCard.style.maxWidth = `${targetWidth}px`;
          clonedCard.style.margin = "0";

          // 1. Transparent backgrounds on all tbody rows so they never paint over multi-row cells
          const rows = clonedCard.querySelectorAll("tbody tr");
          rows.forEach((tr) => {
            tr.style.backgroundColor = "transparent";
            tr.style.background = "none";
          });

          // 2. Ensure ALL table cells (thead th & tbody td) have explicit vertical-align: middle and boxSizing
          const allCells = clonedCard.querySelectorAll("thead th, tbody td");
          allCells.forEach((cell) => {
            cell.style.verticalAlign = "middle";
            cell.style.boxSizing = "border-box";
          });

          // 3. Ensure all tbody td and inner span elements align to vertical center
          const allTbodyCells = clonedCard.querySelectorAll("tbody td");
          allTbodyCells.forEach((td) => {
            td.style.verticalAlign = "middle";
            const spans = td.querySelectorAll("span");
            spans.forEach((s) => {
              s.style.verticalAlign = "middle";
              s.style.display = "inline-block";
            });
          });

          // 4. Ensure all spanned cells (breaks & merged slots) have solid white backgrounds and high contrast text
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
                div.style.fontSize = "13px";
                div.style.textAlign = "center";
                div.style.display = "block";
              }
            }
          });

          // 3. Ensure header title & date rows have exact optical padding and colors in cloned DOM
          const titleRow = clonedCard.querySelector("#schedule-college-title-row");
          if (titleRow) {
            titleRow.style.paddingTop = "7px";
            titleRow.style.paddingBottom = "7px";
            titleRow.style.lineHeight = "1.2";
            titleRow.style.textAlign = "center";
            titleRow.style.backgroundColor = "#ffffff";
            titleRow.style.color = "#000000";
          }
          const dateRow = clonedCard.querySelector("#schedule-date-subtitle-row");
          if (dateRow) {
            dateRow.style.paddingTop = "5px";
            dateRow.style.paddingBottom = "6px";
            dateRow.style.lineHeight = "1.2";
            dateRow.style.textAlign = "center";
            dateRow.style.backgroundColor = "#ffffff";
            dateRow.style.color = "#000000";
          }
        },
      });

      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const safeDate = formattedDate.replace(/[\/\\]/g, "-");
      link.download = `Schedule_${safeDate}_${dayName}.png`;
      link.href = image;
      link.click();

      toast.success("Schedule image downloaded successfully!");
      setZoomLevel(currentZoom);
    } catch (error) {
      console.error("Export PNG error:", error);
      toast.error("Failed to export image. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  // 2. Copy Image to Clipboard
  const handleCopyImage = async () => {
    if (!scheduleCardRef.current) return;
    try {
      setIsExporting(true);
      toast.info("Preparing schedule image for clipboard...", { autoClose: 1200 });

      const currentZoom = zoomLevel;
      setZoomLevel(1);
      await new Promise((r) => setTimeout(r, 100));

      const cardEl = scheduleCardRef.current;
      const targetWidth = contentWidth;
      const targetHeight = cardEl.scrollHeight || cardEl.offsetHeight;

      const canvas = await html2canvas(cardEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: targetWidth,
        height: targetHeight,
        windowWidth: targetWidth,
        onclone: (clonedDoc) => {
          const clonedCard = clonedDoc.getElementById("printable-schedule-card");
          if (!clonedCard) return;

          // Force exact width on cloned element so there is zero extra space
          clonedCard.style.width = `${targetWidth}px`;
          clonedCard.style.minWidth = `${targetWidth}px`;
          clonedCard.style.maxWidth = `${targetWidth}px`;
          clonedCard.style.margin = "0";

          // 1. Transparent backgrounds on all tbody rows so they never paint over multi-row cells
          const rows = clonedCard.querySelectorAll("tbody tr");
          rows.forEach((tr) => {
            tr.style.backgroundColor = "transparent";
            tr.style.background = "none";
          });

          // 2. Ensure ALL table cells (thead th & tbody td) have explicit vertical-align: middle and boxSizing
          const allCells = clonedCard.querySelectorAll("thead th, tbody td");
          allCells.forEach((cell) => {
            cell.style.verticalAlign = "middle";
            cell.style.boxSizing = "border-box";
          });

          // 3. Ensure all tbody td and inner span elements align to vertical center
          const allTbodyCells = clonedCard.querySelectorAll("tbody td");
          allTbodyCells.forEach((td) => {
            td.style.verticalAlign = "middle";
            const spans = td.querySelectorAll("span");
            spans.forEach((s) => {
              s.style.verticalAlign = "middle";
              s.style.display = "inline-block";
            });
          });

          // 4. Ensure all spanned cells (breaks & merged slots) have solid white backgrounds and high contrast text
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
                div.style.fontSize = "13px";
                div.style.textAlign = "center";
                div.style.display = "block";
              }
            }
          });

          // 3. Ensure header title & date rows have exact optical padding and colors in cloned DOM
          const titleRow = clonedCard.querySelector("#schedule-college-title-row");
          if (titleRow) {
            titleRow.style.paddingTop = "7px";
            titleRow.style.paddingBottom = "7px";
            titleRow.style.lineHeight = "1.2";
            titleRow.style.textAlign = "center";
            titleRow.style.backgroundColor = "#ffffff";
            titleRow.style.color = "#000000";
          }
          const dateRow = clonedCard.querySelector("#schedule-date-subtitle-row");
          if (dateRow) {
            dateRow.style.paddingTop = "5px";
            dateRow.style.paddingBottom = "6px";
            dateRow.style.lineHeight = "1.2";
            dateRow.style.textAlign = "center";
            dateRow.style.backgroundColor = "#ffffff";
            dateRow.style.color = "#000000";
          }
        },
      });

      canvas.toBlob(async (blob) => {
        if (!blob) {
          toast.error("Failed to copy image");
          setZoomLevel(currentZoom);
          setIsExporting(false);
          return;
        }
        try {
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": blob }),
          ]);
          setCopied(true);
          toast.success("Schedule copied to clipboard! You can paste in WhatsApp or Docs.");
          setTimeout(() => setCopied(false), 3000);
        } catch (err) {
          console.error("Clipboard write error:", err);
          toast.error("Direct clipboard copy not supported in this browser. Downloading PNG instead.");
          handleExportPNG();
        } finally {
          setZoomLevel(currentZoom);
          setIsExporting(false);
        }
      });
    } catch (error) {
      console.error("Copy error:", error);
      toast.error("Failed to copy image");
      setIsExporting(false);
    }
  };

  // 3. Print Schedule (Clean print CSS)
  const handlePrint = () => {
    window.print();
  };

  // 4. Export to Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const excelHeader = [
        "S.No.",
        "Classes",
        "Groups Name",
        "Strength",
        ...slotsConfig.map((s) => s.type === "break" ? `${s.title} (${s.time})` : `${s.title} - ${s.time}`),
      ];

      const excelRows = [
        [title],
        [headerSubtitle],
        [],
        excelHeader,
      ];

      rows.forEach((r, idx) => {
        const rowCells = [
          r.sNo || idx + 1,
          r.className || "",
          r.groupName || "",
          r.strength || 0,
        ];

        slotsConfig.forEach((s) => {
          if (s.type === "break") {
            rowCells.push(s.title);
          } else if (s.isMerged) {
            rowCells.push(s.mergedText || s.title);
          } else {
            const slotObj = r.slots?.[s.id] || (
              s.id === "slot_1" ? r.slot1 :
              s.id === "slot_2" ? r.slot2 :
              s.id === "slot_3" ? r.slot3 :
              r[s.id]
            );
            const str = slotObj?.rawText || (slotObj?.subject ? `${slotObj.subject} (${slotObj.faculty || ""})` : "");
            rowCells.push(str);
          }
        });

        excelRows.push(rowCells);
      });

      // Total row
      const totalRow = [
        "",
        "Total Students",
        "",
        totalStrength || rows.reduce((s, r) => s + (Number(r.strength) || 0), 0),
      ];
      excelRows.push(totalRow);

      const ws = XLSX.utils.aoa_to_sheet(excelRows);

      // Add merged cells configuration to Excel worksheet
      const merges = [];
      const dataStartRow = 4; // Excel row index for first data item (0-indexed: row 4 is data)
      slotsConfig.forEach((slot, sIdx) => {
        const colIdx = 4 + sIdx; // S.No=0, Classes=1, Groups=2, Strength=3, Slots=4+
        if (slot.type === "break" || slot.isMerged) {
          if (rows.length > 1) {
            merges.push({
              s: { r: dataStartRow, c: colIdx },
              e: { r: dataStartRow + rows.length - 1, c: colIdx },
            });
          }
        } else {
          const spanList = slotSpanMaps[slot.id];
          if (spanList) {
            spanList.forEach((item, rIdx) => {
              if (item.isRendered && item.rowSpan > 1) {
                merges.push({
                  s: { r: dataStartRow + rIdx, c: colIdx },
                  e: { r: dataStartRow + rIdx + item.rowSpan - 1, c: colIdx },
                });
              }
            });
          }
        }
      });
      if (merges.length > 0) {
        ws["!merges"] = merges;
      }

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Daily Schedule");
      const safeDate = formattedDate.replace(/[\/\\]/g, "-");
      XLSX.writeFile(wb, `Daily_Schedule_${safeDate}.xlsx`);
      toast.success("Excel sheet exported successfully!");
    } catch (err) {
      console.error("Excel export error:", err);
      toast.error("Failed to export Excel file");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200 shadow-sm print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-700">Actions:</span>
          <button
            onClick={handleExportPNG}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-orange-600 hover:bg-orange-700 text-white shadow-sm transition disabled:opacity-50"
            title="Download high-resolution image"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? "Exporting..." : "Download PNG"}
          </button>

          <button
            onClick={handleCopyImage}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 transition"
            title="Copy image to clipboard for WhatsApp/Docs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied!" : "Copy Image"}
          </button>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition"
            title="Export to Excel Spreadsheet"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition"
            title="Print Schedule or Save as PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
        </div>

        {/* Zoom Controls & Edit */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg p-0.5">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.1))}
              className="p-1 text-gray-600 hover:text-black rounded"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium text-gray-600 px-1.5">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.4, z + 0.1))}
              className="p-1 text-gray-600 hover:text-black rounded"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1 text-gray-500 hover:text-black rounded"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {onEdit && (
            <button
              onClick={onEdit}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-900 hover:bg-black text-white transition"
            >
              Edit Schedule
            </button>
          )}
        </div>
      </div>

      {/* Main Template Container (Scrollable on small screens, Zoomable) */}
      <div className="overflow-x-auto pb-4">
        <div
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: "top left",
            transition: "transform 0.15s ease-out",
          }}
          className="inline-block min-w-full"
        >
          {/* Printable / Capturable Canvas Container */}
          <div
            ref={scheduleCardRef}
            id="printable-schedule-card"
            className="bg-white border border-black shadow-lg font-sans select-none text-black relative"
            style={{
              fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
              width: `${contentWidth}px`,
              minWidth: `${contentWidth}px`,
              maxWidth: `${contentWidth}px`,
              margin: "0 auto",
            }}
          >
            {/* ================= TOP BRANDING BANNER ================= */}
            <div className="w-full bg-white overflow-hidden border-b border-black">
              <img
                src={itegScheduleBannerHd}
                alt="SSISM & ITEG Official Schedule Banner"
                className="w-full h-auto block select-none"
                style={{
                  width: "100%",
                  height: "auto",
                  display: "block",
                }}
              />
            </div>

            {/* ================= INSTITUTION TITLE & DATE SUBHEADER ================= */}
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
              {/* 1. College Name */}
              <div
                id="schedule-college-title-row"
                className="w-full text-center font-black tracking-wider uppercase text-black border-b border-black select-none"
                style={{
                  fontSize: "14.5px",
                  fontWeight: 900,
                  letterSpacing: "0.04em",
                  lineHeight: "1.2",
                  paddingTop: "7px",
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
                {title}
              </div>

              {/* 2. Date & Day Subheader */}
              <div
                id="schedule-date-subtitle-row"
                className="w-full text-center font-bold tracking-wide text-black select-none"
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  letterSpacing: "0.02em",
                  lineHeight: "1.2",
                  paddingTop: "5px",
                  paddingBottom: "6px",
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

            {/* ================= SCHEDULE TABLE GRID ================= */}
            <div className="w-full">
              <table
                className="w-full border-collapse text-[12px] border-b border-black"
                style={{
                  tableLayout: "fixed",
                  width: `${contentWidth}px`,
                  minWidth: `${contentWidth}px`,
                  maxWidth: `${contentWidth}px`,
                }}
              >
                {/* Column Width Specifications (Wide Landscape Proportions) */}
                <colgroup>
                  <col style={{ width: "55px" }} /> {/* S.No. */}
                  <col style={{ width: "135px" }} /> {/* Classes */}
                  <col style={{ width: "185px" }} /> {/* Groups Name */}
                  <col style={{ width: "80px" }} /> {/* Strength */}
                  {slotsConfig.map((slot) => (
                    <col
                      key={slot.id}
                      style={{ width: slot.type === "break" ? "110px" : "290px" }}
                    />
                  ))}
                </colgroup>

                {/* Table Header Row (Warm Light Peach background #FCE9D8) */}
                <thead>
                  <tr className="bg-[#FCE9D8] text-black font-bold text-center border-b border-black h-[38px]">
                    <th
                      className="border border-black px-1 py-1 text-center font-bold text-[11.5px] bg-[#FCE9D8] align-middle"
                      style={{ verticalAlign: "middle" }}
                    >
                      S.No.
                    </th>
                    <th
                      className="border border-black px-1.5 py-1 text-center font-bold text-[12px] bg-[#FCE9D8] align-middle"
                      style={{ verticalAlign: "middle" }}
                    >
                      Classes
                    </th>
                    <th
                      className="border border-black px-1.5 py-1 text-center font-bold text-[12px] bg-[#FCE9D8] align-middle"
                      style={{ verticalAlign: "middle" }}
                    >
                      Groups Name
                    </th>
                    <th
                      className="border border-black px-1 py-1 text-center font-bold text-[11.5px] bg-[#FCE9D8] align-middle"
                      style={{ verticalAlign: "middle" }}
                    >
                      Strength
                    </th>
                    {slotsConfig.map((slot) => (
                      <th
                        key={slot.id}
                        className={`border border-black px-2 py-1 text-center font-bold bg-[#FCE9D8] align-middle ${
                          slot.type === "break" ? "text-[11.5px]" : "text-[12px]"
                        }`}
                        style={{ verticalAlign: "middle" }}
                      >
                        {slot.type === "break" ? (slot.time || slot.title) : `${slot.title} - ${slot.time}`}
                      </th>
                    ))}
                  </tr>
                </thead>

                {/* Table Data Rows */}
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
                        className="hover:bg-orange-50/20 transition-colors h-[36px]"
                        style={{ backgroundColor: "transparent" }}
                      >
                        {/* 1. S.No. */}
                        <td
                          className="border border-black text-center font-medium text-black px-1 py-1 bg-white align-middle"
                          style={{ verticalAlign: "middle" }}
                        >
                          {row.sNo || idx + 1}
                        </td>

                        {/* 2. Classes (Classroom / Lab) */}
                        <td
                          className="border border-black text-center font-medium text-black px-1.5 py-1 bg-white align-middle"
                          style={{ verticalAlign: "middle" }}
                        >
                          {row.className || "-"}
                        </td>

                        {/* 3. Groups Name */}
                        <td
                          className="border border-black text-center font-medium text-black px-1.5 py-1 bg-white align-middle"
                          style={{ verticalAlign: "middle" }}
                        >
                          {row.groupName || "-"}
                        </td>

                        {/* 4. Strength */}
                        <td
                          className="border border-black text-center font-bold text-black px-1 py-1 bg-white align-middle"
                          style={{ verticalAlign: "middle" }}
                        >
                          {row.strength || 0}
                        </td>

                        {/* Dynamic Slots & Breaks */}
                        {slotsConfig.map((slot) => {
                          const spanData = slotSpanMaps[slot.id]?.[idx] || { isRendered: true, rowSpan: 1 };
                          if (!spanData.isRendered) return null;

                          // 1. Break Period (vertically merged across all rows)
                          if (slot.type === "break") {
                            const breakText =
                              slot.title ||
                              (slot.id?.includes("2") || slot.time?.includes("1:30") || slot.time?.includes("2:")
                                ? (break2Label || "Tea break")
                                : (break1Label || "Lunch Break"));

                            return (
                              <td
                                key={slot.id}
                                rowSpan={spanData.rowSpan}
                                data-break-title={breakText}
                                className="border border-black text-center font-black text-black align-middle bg-white px-1 text-[13px] tracking-wide"
                                style={{
                                  verticalAlign: "middle",
                                  textAlign: "center",
                                  backgroundColor: "#ffffff",
                                  color: "#000000",
                                }}
                              >
                                <div
                                  className="py-2 text-center font-black text-black text-[13px] tracking-wide"
                                  style={{
                                    color: "#000000",
                                    fontWeight: 900,
                                    textAlign: "center",
                                    display: "block",
                                    width: "100%",
                                  }}
                                >
                                  {breakText}
                                </div>
                              </td>
                            );
                          }

                          // 2. Full Merged Lecture Slot (e.g. Activity Lecture / Common Session across all classes)
                          if (slot.isMerged) {
                            return (
                              <td
                                key={slot.id}
                                rowSpan={spanData.rowSpan}
                                className="border border-black text-center font-bold text-black align-middle bg-white px-2.5 py-2 text-[12.5px] leading-snug"
                                style={{
                                  verticalAlign: "middle",
                                  backgroundColor: "#ffffff",
                                  color: "#000000",
                                }}
                              >
                                <div className="max-w-[280px] mx-auto py-1">
                                  {renderSlotContent({ rawText: slot.mergedText || slot.title })}
                                </div>
                              </td>
                            );
                          }

                          // 3. Standard Lecture Slot with optional custom rowSpan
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
                              className={`border border-black text-left px-2.5 py-1 text-[12px] leading-snug bg-white align-middle ${
                                spanData.rowSpan > 1
                                  ? "text-center font-bold bg-[#fafafa]"
                                  : ""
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

            {/* ================= BOTTOM ORANGE STRIPE FOOTER ================= */}
            <div className="w-full h-[26px] bg-[#EF5523]"></div>
          </div>
        </div>
      </div>

      {/* Summary Footer bar outside print canvas */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-gray-500 px-2 print:hidden">
        <div>
          Total Classes Scheduled: <span className="font-semibold text-gray-800">{rows.length}</span> | Total Student Strength: <span className="font-semibold text-gray-800">{totalStrength || rows.reduce((s, r) => s + (Number(r.strength) || 0), 0)}</span>
        </div>
        <div className="text-gray-400">
          Template format complies with Sant Singaji Institute of Science and Management schedule layout.
        </div>
      </div>
    </div>
  );
};

export default ScheduleTemplateView;
