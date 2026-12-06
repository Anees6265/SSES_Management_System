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
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from "lucide-react";
import ssismLogo from "../../../assets/images/logo-ssism.png";
import megLogo from "../../../assets/images/meg-logo.png";
import begLogo from "../../../assets/images/beg-logo.png";
import itegScheduleBannerHd from "../../../assets/images/iteg-schedule-banner-hd.png";
import {
  detectScheduleTemplateType,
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

const ScheduleTemplateView = ({ schedule, onEdit }) => {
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

  const templateType = detectScheduleTemplateType(schedule);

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
    // ITEG default
    const fixedColsWidth = 55 + 135 + 185 + 80;
    const dynamicColsWidth = slotsConfig.reduce(
      (acc, s) => acc + (s.type === "break" ? 110 : 290),
      0
    );
    return Math.max(1540, fixedColsWidth + dynamicColsWidth);
  }, [templateType, slotsConfig, megColumns.length, btechColumns.length]);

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

  // MEG grouped headers (MEG -1, MEG-2, MEG-3)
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

  // B.Tech grouped year headers (FIRST YEAR, SECOND YEAR)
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

  // B.Tech vertical cell span map (per column across slotsConfig)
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
          // Only span across consecutive lecture slots (do not cross a break or merged row)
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

    return html2canvas(cardEl, {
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

        clonedCard.style.width = `${targetWidth}px`;
        clonedCard.style.minWidth = `${targetWidth}px`;
        clonedCard.style.maxWidth = `${targetWidth}px`;
        clonedCard.style.margin = "0";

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
                div.style.fontSize = "13px";
                div.style.textAlign = "center";
                div.style.display = "block";
              }
            }
          });
        }
      },
    });
  };

  // 1. Export as High-Resolution PNG Image
  const handleExportPNG = async () => {
    if (!scheduleCardRef.current) return;
    try {
      setIsExporting(true);
      toast.info("Generating high-resolution schedule image...", { autoClose: 1500 });

      const currentZoom = zoomLevel;
      setZoomLevel(1);
      await new Promise((r) => setTimeout(r, 100));

      const canvas = await captureScheduleCanvas();
      const image = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      const safeDate = formattedDate.replace(/[\/\\]/g, "-");
      link.download = `${templateType}_Schedule_${safeDate}_${dayName}.png`;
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

      const canvas = await captureScheduleCanvas();

      canvas.toBlob(async (blob) => {
        if (!blob) {
          toast.error("Failed to copy image");
          setZoomLevel(currentZoom);
          setIsExporting(false);
          return;
        }
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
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

  // 3. Print Schedule
  const handlePrint = () => {
    window.print();
  };

  // 4. Export to Excel (.xlsx) tailored per department layout
  const handleExportExcel = () => {
    try {
      let excelRows = [];
      let merges = [];

      if (templateType === "MEG") {
        excelRows = [
          [title],
          [subTitle || "Management Excellence Group (MEG)"],
          [`Academic Session ${academicSession} | Date: ${formattedDate} | ${dayName} | ${dayNumber}`],
          [],
          ["Class", ...megColumns.map((c) => c.classGroup)],
          ["Details", ...megColumns.map((c) => c.detailLabel)],
          ["Strength", ...megColumns.map((c) => c.strength || 0)],
          ["Level", ...megColumns.map((c) => c.level || "")],
        ];

        slotsConfig.forEach((slot) => {
          if (slot.type === "break") {
            const rowIdx = excelRows.length;
            excelRows.push([`${slot.title} (${slot.time})`]);
            if (megColumns.length > 0) {
              merges.push({ s: { r: rowIdx, c: 0 }, e: { r: rowIdx, c: megColumns.length } });
            }
          } else if (slot.isMerged) {
            const rowIdx = excelRows.length;
            excelRows.push([`${slot.title} (${slot.time})`, slot.mergedText || slot.title]);
            if (megColumns.length > 1) {
              merges.push({ s: { r: rowIdx, c: 1 }, e: { r: rowIdx, c: megColumns.length } });
            }
          } else {
            const rowIdx = excelRows.length;
            const rowData = [`${slot.title} (${slot.time})`];
            let skip = 0;
            megColumns.forEach((col, cIdx) => {
              if (skip > 0) {
                rowData.push("");
                skip--;
                return;
              }
              const cell = megCells?.[slot.id]?.[col.id] || {};
              const span = Math.min(Math.max(1, Number(cell.colSpan) || 1), megColumns.length - cIdx);
              rowData.push(cell.rawText || "");
              if (span > 1) {
                merges.push({ s: { r: rowIdx, c: 1 + cIdx }, e: { r: rowIdx, c: 1 + cIdx + span - 1 } });
                skip = span - 1;
              }
            });
            excelRows.push(rowData);
          }
        });

        if (footerNotes) {
          excelRows.push([]);
          excelRows.push([footerNotes]);
        }
      } else if (templateType === "BTECH") {
        excelRows = [
          [title],
          [subTitle || "B.TECH COMBINED TIME TABLE"],
          [`DATE: ${formattedDate}`, dayName],
          [],
          ["TIME", ...btechColumns.map((c) => `${c.yearLabel} (${c.dayLabel})`)],
          ["", ...btechColumns.map((c) => `${c.branchName} (Classroom: ${c.classroom})`)],
        ];
        merges.push({ s: { r: 4, c: 0 }, e: { r: 5, c: 0 } });

        slotsConfig.forEach((slot) => {
          if (slot.type === "break") {
            const rowIdx = excelRows.length;
            excelRows.push([slot.time, slot.title]);
            if (btechColumns.length > 1) {
              merges.push({ s: { r: rowIdx, c: 1 }, e: { r: rowIdx, c: btechColumns.length } });
            }
          } else if (slot.isMerged) {
            const rowIdx = excelRows.length;
            excelRows.push([slot.time, slot.mergedText || slot.title]);
            if (btechColumns.length > 1) {
              merges.push({ s: { r: rowIdx, c: 1 }, e: { r: rowIdx, c: btechColumns.length } });
            }
          } else {
            const rowData = [slot.time];
            btechColumns.forEach((col) => {
              const cell = btechCells?.[slot.id]?.[col.id] || {};
              rowData.push(cell.rawText || "");
            });
            excelRows.push(rowData);
          }
        });
      } else if (templateType === "BEG") {
        const excelHeader = [
          "CLASS",
          "NET STRENGTH",
          "LEVEL WISE",
          ...slotsConfig.map((s) => (s.type === "break" ? `${s.title} ${s.time}` : `${s.title} (${s.time})`)),
        ];
        excelRows = [
          ["SCHEDULE"],
          [title],
          [`DATE - ${formattedDate}, ${monthYear}, ${dayName} ${dayNumber}`],
          [],
          excelHeader,
        ];
        rows.forEach((r) => {
          const levels = r.levelBreakdown?.length ? r.levelBreakdown : [{ label: r.groupName || "-" }];
          levels.forEach((lvl, lIdx) => {
            const rowCells = [
              lIdx === 0 ? r.className || "" : "",
              lIdx === 0 ? r.netStrengthText || r.strength || "" : "",
              lvl.label || "",
            ];
            slotsConfig.forEach((s) => {
              if (s.type === "break") {
                rowCells.push(s.title);
              } else if (s.isMerged) {
                rowCells.push(s.mergedText || s.title);
              } else if (lIdx === 0) {
                const slotObj = r.slots?.[s.id] || r[s.id];
                rowCells.push(slotObj?.rawText || "");
              } else {
                rowCells.push("");
              }
            });
            excelRows.push(rowCells);
          });
        });
        if (footerNotes) {
          excelRows.push([footerNotes]);
        }
      } else {
        // ITEG Excel export
        const excelHeader = [
          "S.No.",
          "Classes",
          "Groups Name",
          "Strength",
          ...slotsConfig.map((s) => (s.type === "break" ? `${s.title} (${s.time})` : `${s.title} - ${s.time}`)),
        ];

        excelRows = [[title], [headerSubtitle], [], excelHeader];

        rows.forEach((r, idx) => {
          const rowCells = [r.sNo || idx + 1, r.className || "", r.groupName || "", r.strength || 0];

          slotsConfig.forEach((s) => {
            if (s.type === "break") {
              rowCells.push(s.title);
            } else if (s.isMerged) {
              rowCells.push(s.mergedText || s.title);
            } else {
              const slotObj =
                r.slots?.[s.id] ||
                (s.id === "slot_1" ? r.slot1 : s.id === "slot_2" ? r.slot2 : s.id === "slot_3" ? r.slot3 : r[s.id]);
              const str =
                slotObj?.rawText || (slotObj?.subject ? `${slotObj.subject} (${slotObj.faculty || ""})` : "");
              rowCells.push(str);
            }
          });

          excelRows.push(rowCells);
        });

        excelRows.push([
          "",
          "Total Students",
          "",
          totalStrength || rows.reduce((s, r) => s + (Number(r.strength) || 0), 0),
        ]);

        const dataStartRow = 4;
        slotsConfig.forEach((slot, sIdx) => {
          const colIdx = 4 + sIdx;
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
      }

      const ws = XLSX.utils.aoa_to_sheet(excelRows);
      if (merges.length > 0) ws["!merges"] = merges;

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `${templateType} Schedule`);
      const safeDate = formattedDate.replace(/[\/\\]/g, "-");
      XLSX.writeFile(wb, `${templateType}_Schedule_${safeDate}.xlsx`);
      toast.success("Excel sheet exported successfully!");
    } catch (err) {
      console.error("Excel export error:", err);
      toast.error("Failed to export Excel file");
    }
  };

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
    <div className="flex flex-col gap-4">
      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-gray-200 shadow-sm print:hidden">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold text-gray-700">Actions:</span>
          <button
            onClick={handleExportPNG}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-orange-600 hover:bg-orange-700 text-white shadow-sm transition disabled:opacity-50 cursor-pointer"
            title="Download high-resolution image"
          >
            <Download className="w-3.5 h-3.5" />
            {isExporting ? "Exporting..." : "Download PNG"}
          </button>

          <button
            onClick={handleCopyImage}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 transition cursor-pointer"
            title="Copy image to clipboard for WhatsApp/Docs"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied!" : "Copy Image"}
          </button>

          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
            title="Export to Excel Spreadsheet"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export Excel
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition cursor-pointer"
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
              className="p-1 text-gray-600 hover:text-black rounded cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-medium text-gray-600 px-1.5">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.4, z + 0.1))}
              className="p-1 text-gray-600 hover:text-black rounded cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setZoomLevel(1)}
              className="p-1 text-gray-500 hover:text-black rounded cursor-pointer"
              title="Reset Zoom"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {onEdit && (
            <button
              onClick={onEdit}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gray-900 hover:bg-black text-white transition cursor-pointer"
            >
              Edit Schedule
            </button>
          )}
        </div>
      </div>

      {/* Main Template Container */}
      <div className="overflow-x-auto pb-4">
        <div
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: "top left",
            transition: "transform 0.15s ease-out",
          }}
          className="inline-block min-w-full"
        >
          {/* ================= TEMPLATE 1: MEG ================= */}
          {templateType === "MEG" && (
            <div
              ref={scheduleCardRef}
              id="printable-schedule-card"
              className="bg-white border-2 border-[#0A2246] shadow-lg font-sans select-none text-black relative"
              style={{
                fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                width: `${contentWidth}px`,
                minWidth: `${contentWidth}px`,
                maxWidth: `${contentWidth}px`,
                margin: "0 auto",
              }}
            >
              {/* MEG Top 3-Panel Header */}
              <div className="grid grid-cols-12 border-b-2 border-[#0A2246] bg-white">
                {/* Left: SSISM Educational Society */}
                <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-3 border-r border-slate-300 bg-white">
                  <img src={ssismLogo} alt="SSISM Logo" className="w-16 h-16 object-contain shrink-0" />
                  <div className="text-left leading-tight">
                    <div className="text-[14px] font-black text-slate-900 tracking-wide">SANT SINGAJI</div>
                    <div className="text-[14px] font-black text-slate-900 tracking-wide">EDUCATIONAL</div>
                    <div className="text-[14px] font-black text-slate-900 tracking-wide">SOCIETY</div>
                  </div>
                </div>

                {/* Center: Dark Navy + Orange Date Strip */}
                <div className="col-span-6 flex flex-col">
                  <div className="bg-[#0A2246] text-center px-4 py-2.5 flex-1 flex flex-col justify-center">
                    <div className="text-white font-black text-[19px] tracking-wide leading-tight">
                      {title || "Sant Singaji Institute of Science and Management"}
                    </div>
                    <div className="text-[#FBBF24] font-extrabold text-[15px] tracking-wide mt-0.5">
                      {subTitle || "Management Excellence Group (MEG)"}
                    </div>
                  </div>
                  <div className="bg-[#EF7D00] text-center px-4 py-1.5 border-t border-white/20">
                    <div className="text-white font-extrabold text-[13px] leading-snug">
                      Academic Session {academicSession || "2026-27"}
                    </div>
                    <div className="text-white font-bold text-[13px] leading-snug">
                      Date: {formattedDate} &nbsp;|&nbsp; {dayName}
                      {dayNumber ? `  |  ${dayNumber}` : ""}
                    </div>
                  </div>
                </div>

                {/* Right: MEG SSISM */}
                <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-3 border-l border-slate-300 bg-white">
                  <img src={megLogo} alt="MEG Logo" className="w-16 h-16 object-contain shrink-0" />
                  <div className="text-left leading-none">
                    <div className="text-[22px] font-black text-slate-900 tracking-tight">MEG</div>
                    <div className="text-[22px] font-black text-slate-900 tracking-tight mt-0.5">SSISM</div>
                  </div>
                </div>
              </div>

              {/* MEG Grid Table */}
              <table className="w-full border-collapse text-[12.5px]" style={{ tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "145px" }} />
                  {megColumns.map((col) => (
                    <col key={col.id} />
                  ))}
                </colgroup>

                <thead>
                  {/* Row 1: Class Groups */}
                  <tr>
                    <th className="border border-slate-400 bg-white text-slate-900 font-bold py-1.5 px-2 text-center">
                      Class
                    </th>
                    {megClassGroups.map((grp, idx) => (
                      <th
                        key={`${grp.label}-${idx}`}
                        colSpan={grp.colSpan}
                        className="border border-slate-400 bg-[#0A2246] text-white font-extrabold py-1.5 px-2 text-center text-[13px] tracking-wide"
                      >
                        {grp.label}
                      </th>
                    ))}
                  </tr>

                  {/* Row 2: Details (Courses/Sections) */}
                  <tr>
                    <th className="border border-slate-400 bg-[#EF7D00] text-white font-extrabold py-1.5 px-2 text-center">
                      Details
                    </th>
                    {megColumns.map((col) => (
                      <th
                        key={col.id}
                        className="border border-slate-400 bg-[#EF7D00] text-white font-bold py-1.5 px-2 text-center underline underline-offset-2"
                      >
                        {col.detailLabel || "-"}
                      </th>
                    ))}
                  </tr>

                  {/* Row 3: Strength */}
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

                  {/* Row 4: Level */}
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
                            className="border border-slate-400 bg-[#EA580C] text-white font-black text-center py-1.5 px-3 text-[13px] tracking-wider uppercase"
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
                            <div className="text-[12.5px]">{slot.title}</div>
                            <div className="text-[11px] font-bold mt-0.5">{slot.time}</div>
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
                          <div className="text-[12.5px]">{slot.title}</div>
                          <div className="text-[11px] font-bold mt-0.5">{slot.time}</div>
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

              {/* MEG Dark Navy Footer Notes */}
              {footerNotes && (
                <div className="bg-[#0A2246] text-white text-center font-bold text-[12.5px] px-4 py-2 border-t border-slate-400 whitespace-pre-line leading-relaxed">
                  {footerNotes}
                </div>
              )}
            </div>
          )}

          {/* ================= TEMPLATE 2: BEG ================= */}
          {templateType === "BEG" && (
            <div
              ref={scheduleCardRef}
              id="printable-schedule-card"
              className="bg-white border-2 border-[#3B66C4] shadow-lg font-sans select-none text-black relative"
              style={{
                fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                width: `${contentWidth}px`,
                minWidth: `${contentWidth}px`,
                maxWidth: `${contentWidth}px`,
                margin: "0 auto",
              }}
            >
              {/* BEG Top 3-Panel Header */}
              <div className="grid grid-cols-12 border-b-2 border-[#3B66C4] bg-white">
                {/* Left: BEG SSISM */}
                <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-2.5 border-r border-[#3B66C4] bg-white">
                  <img src={begLogo} alt="BEG Logo" className="w-16 h-16 object-contain shrink-0" />
                  <div className="text-left leading-none">
                    <div className="text-[22px] font-black text-slate-900 tracking-wider">BEG</div>
                    <div className="text-[20px] font-black text-slate-900 tracking-wider mt-1">SSISM</div>
                  </div>
                </div>

                {/* Center: Periwinkle Blue Stacked Title */}
                <div className="col-span-6 flex flex-col bg-[#6C95E8] text-white text-center">
                  <div className="py-1.5 px-4 font-black text-[22px] tracking-widest border-b border-white/60 uppercase">
                    SCHEDULE
                  </div>
                  <div className="py-1.5 px-4 font-extrabold text-[15px] tracking-wide border-b border-white/60 uppercase">
                    {title || "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT"}
                  </div>
                  <div className="py-1.5 px-4 font-extrabold text-[13.5px] tracking-wide uppercase">
                    DATE - {formattedDate}, {String(monthYear || "").split(" ")[0]?.toUpperCase()},{dayName?.toUpperCase()}{" "}
                    {dayNumber ? dayNumber.toUpperCase() : ""}
                  </div>
                </div>

                {/* Right: SSISM Educational Society */}
                <div className="col-span-3 flex items-center justify-center gap-3 px-4 py-2.5 border-l border-[#3B66C4] bg-white">
                  <img src={ssismLogo} alt="SSISM Logo" className="w-16 h-16 object-contain shrink-0" />
                  <div className="text-left leading-tight">
                    <div className="text-[13px] font-black text-slate-900 tracking-wide">SANT SINGAJI</div>
                    <div className="text-[13px] font-black text-slate-900 tracking-wide">EDUCATIONAL</div>
                    <div className="text-[13px] font-black text-slate-900 tracking-wide">SOCIETY</div>
                  </div>
                </div>
              </div>

              {/* BEG Table Grid */}
              <table className="w-full border-collapse text-[12.5px]" style={{ tableLayout: "fixed" }}>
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
                        <th key={slot.id} className="border border-slate-700 py-2 px-2 uppercase text-[12px]">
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
                        <tr key={`${rIdx}-${subIdx}`} className="h-[36px]">
                          {subIdx === 0 && (
                            <>
                              <td
                                rowSpan={subCount}
                                className="border border-slate-700 bg-[#9AB8F5] text-black font-extrabold text-center px-2 py-2 align-middle text-[13px]"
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
                                    className="border border-slate-700 bg-[#6C95E8] text-white font-extrabold text-center px-2 py-3 align-middle text-[12.5px] leading-snug"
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

              {/* BEG Footer Bar */}
              <div className="bg-[#6C95E8] text-white font-extrabold text-center text-[13.5px] py-2 px-4 border-t border-slate-700">
                {footerNotes || "Spare Faculty - None"}
              </div>
            </div>
          )}

          {/* ================= TEMPLATE 3: B.TECH (SSEC) ================= */}
          {templateType === "BTECH" && (
            <div
              ref={scheduleCardRef}
              id="printable-schedule-card"
              className="bg-white border-2 border-[#15305B] shadow-lg font-sans select-none text-black relative"
              style={{
                fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
                width: `${contentWidth}px`,
                minWidth: `${contentWidth}px`,
                maxWidth: `${contentWidth}px`,
                margin: "0 auto",
              }}
            >
              {/* B.Tech Top Header */}
              <div className="w-full text-center">
                <div className="bg-[#15305B] text-white font-black text-[22px] tracking-wider py-2.5 px-4 uppercase border-b border-slate-400">
                  {title || "SANT SINGAJI ENGINEERING COLLEGE"}
                </div>
                <div className="bg-[#DCEAF7] text-[#15305B] font-black text-[17px] tracking-wide py-1.5 px-4 uppercase border-b border-slate-400">
                  {subTitle || "B.TECH COMBINED TIME TABLE"}
                </div>
                <div className="grid grid-cols-12 border-b border-slate-500 text-[13.5px] font-bold">
                  <div className="col-span-7 bg-[#EFF6FC] text-[#15305B] py-1.5 px-4 text-center border-r border-slate-400">
                    DATE: {formattedDate.replace(/-/g, "/")}
                  </div>
                  <div className="col-span-5 bg-[#FFF5CC] text-[#15305B] py-1.5 px-4 text-center">
                    {dayName}
                  </div>
                </div>
              </div>

              {/* B.Tech Combined Time Table Grid */}
              <table className="w-full border-collapse text-[12.5px]" style={{ tableLayout: "fixed" }}>
                <colgroup>
                  <col style={{ width: "175px" }} />
                  {btechColumns.map((col) => (
                    <col key={col.id} />
                  ))}
                </colgroup>

                <thead>
                  {/* Row 1: Year Group Headers */}
                  <tr>
                    <th
                      rowSpan={2}
                      className="border border-slate-500 bg-[#15305B] text-white font-black text-[15px] tracking-wider py-3 px-2 text-center align-middle uppercase"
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
                          className="border border-slate-500 text-white font-black text-[14px] py-2 px-3 text-center tracking-wide"
                        >
                          {grp.yearLabel}
                          {grp.dayLabel ? ` (${grp.dayLabel})` : ""}
                        </th>
                      );
                    })}
                  </tr>

                  {/* Row 2: Branch & Classroom */}
                  <tr>
                    {btechColumns.map((col) => {
                      const theme = BTECH_COLUMN_THEMES[col.themeColor] || BTECH_COLUMN_THEMES.blue;
                      return (
                        <th
                          key={col.id}
                          style={{ backgroundColor: theme.headerBg }}
                          className="border border-slate-500 text-[#15305B] py-2 px-2 text-center leading-tight"
                        >
                          <div className="font-black text-[13.5px]">{col.branchName || "-"}</div>
                          {col.classroom && (
                            <div className="font-bold text-[12px] mt-0.5">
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
                          <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2 px-2 text-[12px]">
                            {slot.time}
                          </td>
                          <td
                            colSpan={Math.max(1, btechColumns.length)}
                            className="border border-slate-500 bg-[#FFF5CC] text-[#15305B] font-extrabold text-center py-2 px-3 text-[13px]"
                          >
                            {slot.title}
                          </td>
                        </tr>
                      );
                    }

                    if (slot.isMerged) {
                      return (
                        <tr key={slot.id}>
                          <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2.5 px-2 text-[12px]">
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
                        <td className="border border-slate-500 bg-[#15305B] text-white font-extrabold text-center py-2.5 px-2 text-[12px]">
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
                <div className="bg-[#15305B] text-white text-center font-bold text-[12px] py-1.5 px-4 border-t border-slate-500">
                  {footerNotes}
                </div>
              )}
            </div>
          )}

          {/* ================= TEMPLATE 4: ITEG (DEFAULT STANDARD) ================= */}
          {templateType === "ITEG" && (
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
              {/* TOP BRANDING BANNER */}
              <div className="w-full bg-white overflow-hidden border-b border-black">
                <img
                  src={itegScheduleBannerHd}
                  alt="SSISM & ITEG Official Schedule Banner"
                  className="w-full h-auto block select-none"
                  style={{ width: "100%", height: "auto", display: "block" }}
                />
              </div>

              {/* INSTITUTION TITLE & DATE SUBHEADER */}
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

              {/* SCHEDULE TABLE GRID */}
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
                    <tr className="bg-[#FCE9D8] text-black font-bold text-center border-b border-black h-[38px]">
                      <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px] bg-[#FCE9D8] align-middle">
                        S.No.
                      </th>
                      <th className="border border-black px-1.5 py-1 text-center font-bold text-[12px] bg-[#FCE9D8] align-middle">
                        Classes
                      </th>
                      <th className="border border-black px-1.5 py-1 text-center font-bold text-[12px] bg-[#FCE9D8] align-middle">
                        Groups Name
                      </th>
                      <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px] bg-[#FCE9D8] align-middle">
                        Strength
                      </th>
                      {slotsConfig.map((slot) => (
                        <th
                          key={slot.id}
                          className={`border border-black px-2 py-1 text-center font-bold bg-[#FCE9D8] align-middle ${
                            slot.type === "break" ? "text-[11.5px]" : "text-[12px]"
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
                          className="hover:bg-orange-50/20 transition-colors h-[36px]"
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
                                  className="border border-black text-center font-black text-black align-middle bg-white px-1 text-[13px] tracking-wide"
                                >
                                  <div className="py-2 text-center font-black text-black text-[13px] tracking-wide">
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
                                  className="border border-black text-center font-bold text-black align-middle bg-white px-2.5 py-2 text-[12.5px] leading-snug"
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
                                className={`border border-black text-left px-2.5 py-1 text-[12px] leading-snug bg-white align-middle ${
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

              {/* BOTTOM ORANGE STRIPE FOOTER */}
              <div className="w-full h-[26px] bg-[#EF5523]" />
            </div>
          )}
        </div>
      </div>

      {/* Summary Footer bar outside print canvas */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-gray-500 px-2 print:hidden">
        <div>
          Department: <span className="font-semibold text-gray-800">{schedule.department || templateType}</span> |{" "}
          {templateType === "BTECH" ? "Branches" : "Classes/Batches"}:{" "}
          <span className="font-semibold text-gray-800">{computedUnitCount}</span>
          {templateType !== "BTECH" && (
            <>
              {" "}
              | Total Student Strength: <span className="font-semibold text-gray-800">{computedStrength}</span>
            </>
          )}
        </div>
        <div className="text-gray-400">
          Official {templateType} schedule layout for {title}.
        </div>
      </div>
    </div>
  );
};

export default ScheduleTemplateView;
