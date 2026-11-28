import React, { useRef, useState } from "react";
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

/**
 * Helper to render slot text with faculty name in bold parenthesis
 * e.g. "Tuple (Saheer Sir )" -> "Tuple " + <strong>(Saheer Sir )</strong>
 */
export const renderSlotContent = (slot) => {
  if (!slot) return <span className="text-gray-400 italic">-</span>;

  let textToParse = "";

  if (typeof slot === "string") {
    textToParse = slot.trim();
  } else if (slot.rawText && slot.rawText.trim()) {
    textToParse = slot.rawText.trim();
  } else if (slot.subject || slot.faculty) {
    const facultyPart = slot.faculty ? ` (${slot.faculty})` : "";
    textToParse = `${slot.subject || ""}${facultyPart}`.trim();
  }

  if (!textToParse) return <span className="text-gray-400 italic">-</span>;

  // Match subject and (faculty / teacher)
  const match = textToParse.match(/^(.*?)(?:\s*(\([^)]+\)))?$/);
  if (match && match[2]) {
    const subject = match[1].trim();
    const faculty = match[2].trim();
    return (
      <span className="leading-tight">
        {subject && <span className="text-gray-900 font-normal">{subject} </span>}
        <strong className="font-bold text-black">{faculty}</strong>
      </span>
    );
  }

  return <span className="text-gray-900 font-medium">{textToParse}</span>;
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

  // Header subtitle format: "November 2026, Date 19-11-2026 (Thursday) (Day 68)"
  const headerSubtitle = `${monthYear}, Date ${formattedDate} (${dayName})${
    dayNumber ? ` (${dayNumber.startsWith("Day") ? dayNumber : `Day ${dayNumber}`})` : ""
  }`;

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

      const canvas = await html2canvas(scheduleCardRef.current, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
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
      const canvas = await html2canvas(scheduleCardRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });

      canvas.toBlob(async (blob) => {
        if (!blob) {
          toast.error("Failed to copy image");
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
        }
      });
    } catch (error) {
      console.error("Copy error:", error);
      toast.error("Failed to copy image");
    } finally {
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
      const excelRows = [
        [title],
        [headerSubtitle],
        [],
        [
          "S.No.",
          "Classes",
          "Groups Name",
          "Strength",
          `Slot 1 - ${slot1Time}`,
          `${break1Time} (${break1Label})`,
          `Slot 2 - ${slot2Time}`,
          `${break2Time} (${break2Label})`,
          `Slot 3 Time- ${slot3Time}`,
        ],
      ];

      rows.forEach((r, idx) => {
        const slot1Str = r.slot1?.rawText || (r.slot1?.subject ? `${r.slot1.subject} (${r.slot1.faculty || ""})` : "");
        const slot2Str = r.slot2?.rawText || (r.slot2?.subject ? `${r.slot2.subject} (${r.slot2.faculty || ""})` : "");
        const slot3Str = r.slot3?.rawText || (r.slot3?.subject ? `${r.slot3.subject} (${r.slot3.faculty || ""})` : "");

        excelRows.push([
          r.sNo || idx + 1,
          r.className || "",
          r.groupName || "",
          r.strength || 0,
          slot1Str,
          break1Label,
          slot2Str,
          break2Label,
          slot3Str,
        ]);
      });

      // Total row
      excelRows.push([
        "",
        "Total Students",
        "",
        totalStrength || rows.reduce((s, r) => s + (Number(r.strength) || 0), 0),
        "",
        "",
        "",
        "",
        "",
      ]);

      const ws = XLSX.utils.aoa_to_sheet(excelRows);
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
            className="w-full min-w-[1020px] bg-white border border-gray-300 shadow-lg font-sans select-none text-black relative"
            style={{
              fontFamily: "'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
            }}
          >
            {/* ================= TOP BRANDING BANNER ================= */}
            <div className="relative w-full h-[88px] overflow-hidden bg-white px-4 pt-1 flex items-center justify-between border-b border-gray-300">
              {/* Abstract decorative orange and yellow flowing waves */}
              <div className="absolute top-0 left-0 right-[250px] bottom-0 pointer-events-none overflow-hidden">
                <svg
                  viewBox="0 0 850 88"
                  className="w-full h-full preserve-3d"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  {/* Top Primary Orange Curving Bar */}
                  <path
                    d="M 0 0 L 640 0 C 665 0 675 10 675 24 C 675 36 665 44 640 44 L 0 44 Z"
                    fill="#EF5523"
                  />
                  {/* Middle Accent Strip */}
                  <path
                    d="M 120 44 L 620 44 C 632 44 638 49 638 56 C 638 63 632 68 620 68 L 120 68 Z"
                    fill="#F78D38"
                  />
                  {/* Bottom Yellow/Amber Bar */}
                  <path
                    d="M 0 54 L 560 54 C 580 54 590 60 590 68 C 590 76 580 82 560 82 L 0 82 Z"
                    fill="#FDB813"
                  />
                </svg>
              </div>

              {/* Spacer for left side banner graphics */}
              <div className="z-10 flex-1"></div>

              {/* Logos on Top Right */}
              <div className="z-10 flex items-center gap-3 pr-2 pl-4 bg-white/90 backdrop-blur-sm rounded-l-lg py-1">
                {/* SSISM Circular Logo */}
                <div className="flex flex-col items-center">
                  <img
                    src={ssismLogo}
                    alt="SSISM Logo"
                    className="h-[54px] w-auto object-contain"
                  />
                </div>

                {/* Divider Line */}
                <div className="h-10 w-[1px] bg-gray-300 mx-0.5"></div>

                {/* ITEG Logo */}
                <div className="flex flex-col items-center">
                  <img
                    src={itegLogo}
                    alt="ITEG Logo"
                    className="h-[54px] w-auto object-contain"
                  />
                </div>
              </div>
            </div>

            {/* ================= INSTITUTION TITLE & DATE SUBHEADER ================= */}
            <div className="w-full bg-white text-center border-t border-b border-black">
              {/* Institution Name */}
              <h1 className="text-[17px] font-black tracking-wider text-black py-1.5 uppercase leading-none">
                {title}
              </h1>

              {/* Horizontal Separator Line */}
              <div className="w-full border-t border-black"></div>

              {/* Subheader: Month Year, Date DD-MM-YYYY (Day of Week) (Day XX) */}
              <h2 className="text-[13px] font-bold text-black py-1 leading-tight tracking-wide bg-white">
                {headerSubtitle}
              </h2>
            </div>

            {/* ================= SCHEDULE TABLE GRID ================= */}
            <div className="w-full">
              <table
                className="w-full border-collapse text-[12px] border-b border-black"
                style={{ tableLayout: "fixed" }}
              >
                {/* Column Width Specifications */}
                <colgroup>
                  <col style={{ width: "48px" }} /> {/* S.No. */}
                  <col style={{ width: "95px" }} /> {/* Classes */}
                  <col style={{ width: "135px" }} /> {/* Groups Name */}
                  <col style={{ width: "62px" }} /> {/* Strength */}
                  <col style={{ width: "175px" }} /> {/* Slot 1 */}
                  <col style={{ width: "88px" }} /> {/* Lunch Break */}
                  <col style={{ width: "175px" }} /> {/* Slot 2 */}
                  <col style={{ width: "80px" }} /> {/* Tea break */}
                  <col style={{ width: "175px" }} /> {/* Slot 3 */}
                </colgroup>

                {/* Table Header Row (Warm Light Peach background #FCE9D8) */}
                <thead>
                  <tr className="bg-[#FCE9D8] text-black font-bold text-center border-b border-black h-[38px]">
                    <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px]">
                      S.No.
                    </th>
                    <th className="border border-black px-1.5 py-1 text-center font-bold text-[12px]">
                      Classes
                    </th>
                    <th className="border border-black px-1.5 py-1 text-center font-bold text-[12px]">
                      Groups Name
                    </th>
                    <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px]">
                      Strength
                    </th>
                    <th className="border border-black px-2 py-1 text-center font-bold text-[12px]">
                      Slot 1 - {slot1Time}
                    </th>
                    <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px]">
                      {break1Time}
                    </th>
                    <th className="border border-black px-2 py-1 text-center font-bold text-[12px]">
                      Slot 2 - {slot2Time}
                    </th>
                    <th className="border border-black px-1 py-1 text-center font-bold text-[11.5px]">
                      {break2Time}
                    </th>
                    <th className="border border-black px-2 py-1 text-center font-bold text-[12px]">
                      Slot 3 Time- {slot3Time}
                    </th>
                  </tr>
                </thead>

                {/* Table Data Rows */}
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="border border-black py-8 text-center text-gray-500 italic"
                      >
                        No classes scheduled for this date.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="bg-white hover:bg-orange-50/20 transition-colors h-[36px]"
                      >
                        {/* 1. S.No. */}
                        <td className="border border-black text-center font-medium text-black px-1 py-1">
                          {row.sNo || idx + 1}
                        </td>

                        {/* 2. Classes (Classroom / Lab) */}
                        <td className="border border-black text-center font-medium text-black px-1.5 py-1">
                          {row.className || "-"}
                        </td>

                        {/* 3. Groups Name */}
                        <td className="border border-black text-center font-medium text-black px-1.5 py-1">
                          {row.groupName || "-"}
                        </td>

                        {/* 4. Strength */}
                        <td className="border border-black text-center font-bold text-black px-1 py-1">
                          {row.strength || 0}
                        </td>

                        {/* 5. Slot 1 Activity & Faculty */}
                        <td className="border border-black text-left px-2.5 py-1 text-[12px] leading-snug">
                          {renderSlotContent(row.slot1)}
                        </td>

                        {/* 6. Lunch Break (Merged across all rows on row 0) */}
                        {idx === 0 && (
                          <td
                            rowSpan={rows.length}
                            className="border border-black text-center font-bold text-black align-middle bg-white px-1 text-[13px] tracking-wide"
                          >
                            <div className="py-2">{break1Label}</div>
                          </td>
                        )}

                        {/* 7. Slot 2 Activity & Faculty */}
                        <td className="border border-black text-left px-2.5 py-1 text-[12px] leading-snug">
                          {renderSlotContent(row.slot2)}
                        </td>

                        {/* 8. Tea break (Merged across all rows on row 0) */}
                        {idx === 0 && (
                          <td
                            rowSpan={rows.length}
                            className="border border-black text-center font-bold text-black align-middle bg-white px-1 text-[13px] tracking-wide"
                          >
                            <div className="py-2">{break2Label}</div>
                          </td>
                        )}

                        {/* 9. Slot 3 Activity & Faculty */}
                        <td className="border border-black text-left px-2.5 py-1 text-[12px] leading-snug">
                          {renderSlotContent(row.slot3)}
                        </td>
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
