const Level = require("../models/department/Level");
const SubLevel = require("../models/department/SubLevel");

/**
 * Resolve display names for a student's academic level and sub-level.
 */
async function resolveLevelNames(levelId, subLevelId) {
  const [levelDoc, subLevelDoc] = await Promise.all([
    levelId ? Level.findById(levelId).select("name").lean().catch(() => null) : null,
    subLevelId ? SubLevel.findById(subLevelId).select("name").lean().catch(() => null) : null,
  ]);
  return {
    fromLevelName: levelDoc?.name || "",
    fromSubLevelName: subLevelDoc?.name || "",
  };
}

/**
 * Build a normalized internship history record from internship details.
 */
function buildInternshipHistoryEntry(details, levelNames = {}, overrides = {}) {
  return {
    companyName: String(details.companyName || "").trim(),
    position: String(details.position || "Intern").trim() || "Intern",
    location: String(details.location || "—").trim() || "—",
    internshipType: details.internshipType === "Unpaid" ? "Unpaid" : "Paid",
    stipend: details.stipend ? String(details.stipend).trim() : "",
    startDate: details.startDate || details.markedAt || new Date(),
    endDate: overrides.endDate !== undefined ? overrides.endDate : (details.endDate || null),
    status: overrides.status || "Ongoing",
    source: overrides.source || "Manual",
    fromLevelId: details.fromLevelId || null,
    fromLevelName: levelNames.fromLevelName || "",
    fromSubLevelId: details.fromSubLevelId || null,
    fromSubLevelName: levelNames.fromSubLevelName || "",
    fromSyllabusVersionId: details.fromSyllabusVersionId || null,
    markedBy: details.markedBy || null,
    markedByName: details.markedByName || "",
    markedAt: details.markedAt || new Date(),
    revertedBy: overrides.revertedBy || null,
    revertedByName: overrides.revertedByName || "",
    revertedAt: overrides.revertedAt || null,
    completionNote: overrides.completionNote || "",
  };
}

/**
 * Append (or refresh) an Ongoing entry in student.internshipHistory when marked in Internship.
 */
async function recordOngoingInternship(student, details, options = {}) {
  if (!student || !details?.companyName) return;
  if (!Array.isArray(student.internshipHistory)) {
    student.internshipHistory = [];
  }

  const levelNames = await resolveLevelNames(details.fromLevelId, details.fromSubLevelId);
  const entry = buildInternshipHistoryEntry(details, levelNames, {
    status: "Ongoing",
    source: options.source || "Manual",
  });

  // Close any stale Ongoing entry before recording a new internship
  for (const existing of student.internshipHistory) {
    if (existing.status === "Ongoing") {
      existing.status = "Completed";
      existing.endDate = existing.endDate || new Date();
      existing.revertedAt = existing.revertedAt || new Date();
    }
  }

  student.internshipHistory.push(entry);
  if (typeof student.markModified === "function") {
    student.markModified("internshipHistory");
  }
}

/**
 * Close the active Ongoing internship in history (including legacy fallback if history was empty).
 */
async function closeOngoingInternship(student, options = {}) {
  if (!student) return;
  if (!Array.isArray(student.internshipHistory)) {
    student.internshipHistory = [];
  }

  const targetStatus = options.targetStatus || "Completed";
  const now = new Date();
  const completionDate = options.endDate || now;

  // Locate latest Ongoing entry
  let ongoingEntry = null;
  for (let i = student.internshipHistory.length - 1; i >= 0; i--) {
    if (student.internshipHistory[i]?.status === "Ongoing") {
      ongoingEntry = student.internshipHistory[i];
      break;
    }
  }

  if (ongoingEntry) {
    ongoingEntry.status = targetStatus;
    ongoingEntry.endDate = ongoingEntry.endDate || completionDate;
    ongoingEntry.revertedBy = options.revertedBy || null;
    ongoingEntry.revertedByName = options.revertedByName || "";
    ongoingEntry.revertedAt = now;
    if (options.completionNote) {
      ongoingEntry.completionNote = options.completionNote;
    }
    if (!ongoingEntry.fromLevelName || !ongoingEntry.fromSubLevelName) {
      const resolved = await resolveLevelNames(ongoingEntry.fromLevelId, ongoingEntry.fromSubLevelId);
      if (!ongoingEntry.fromLevelName) ongoingEntry.fromLevelName = resolved.fromLevelName;
      if (!ongoingEntry.fromSubLevelName) ongoingEntry.fromSubLevelName = resolved.fromSubLevelName;
    }
    if (typeof student.markModified === "function") {
      student.markModified("internshipHistory");
    }
    return;
  }

  // Legacy fallback: capture active internshipDetails if student was marked before history existed
  if (student.internshipDetails?.companyName) {
    const levelNames = await resolveLevelNames(
      student.internshipDetails.fromLevelId || student.internshipFromLevelId,
      student.internshipDetails.fromSubLevelId || student.internshipFromSubLevelId
    );
    const legacyEntry = buildInternshipHistoryEntry(
      {
        ...(typeof student.internshipDetails.toObject === "function"
          ? student.internshipDetails.toObject()
          : student.internshipDetails),
        fromLevelId: student.internshipDetails.fromLevelId || student.internshipFromLevelId,
        fromSubLevelId: student.internshipDetails.fromSubLevelId || student.internshipFromSubLevelId,
        fromSyllabusVersionId: student.internshipDetails.fromSyllabusVersionId || student.internshipFromSyllabusVersionId,
      },
      levelNames,
      {
        status: targetStatus,
        endDate: student.internshipDetails.endDate || completionDate,
        revertedBy: options.revertedBy || null,
        revertedByName: options.revertedByName || "",
        revertedAt: now,
        completionNote: options.completionNote || "",
      }
    );
    student.internshipHistory.push(legacyEntry);
    if (typeof student.markModified === "function") {
      student.markModified("internshipHistory");
    }
  }
}

module.exports = {
  resolveLevelNames,
  buildInternshipHistoryEntry,
  recordOngoingInternship,
  closeOngoingInternship,
};
