/**
 * Shared helpers to normalize & format a student's ongoing and completed internships
 * across Admin Profile, Student Portal Profile, Report Cards, and PDFs.
 */

export const formatInternshipDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatInternshipCompensation = (entry) => {
  if (!entry) return "—";
  if (entry.internshipType === "Unpaid") return "Unpaid";
  const stipend = String(entry.stipend || "").trim();
  if (!stipend) return "Paid";
  const hasCurrency = stipend.includes("₹") || /rs\.?/i.test(stipend);
  return `Paid · ${hasCurrency ? stipend : `₹${stipend}`}`;
};

export const getNormalizedInternshipHistory = (student, secondaryStudent = null) => {
  const historyList = Array.isArray(student?.internshipHistory) && student.internshipHistory.length > 0
    ? student.internshipHistory
    : Array.isArray(secondaryStudent?.internshipHistory)
      ? secondaryStudent.internshipHistory
      : [];

  const entries = historyList
    .filter((item) => item && item.companyName)
    .map((item) => ({ ...item }));

  // Fallback for legacy internshipDetails records created before internshipHistory existed
  const activeDetails = student?.internshipDetails?.companyName
    ? student.internshipDetails
    : secondaryStudent?.internshipDetails?.companyName
      ? secondaryStudent.internshipDetails
      : null;

  const isCurrentlyInInternship =
    (student?.status || secondaryStudent?.status) === "Internship";

  const hasOngoingInHistory = entries.some((e) => e.status === "Ongoing");

  if (activeDetails && !hasOngoingInHistory && (isCurrentlyInInternship || entries.length === 0)) {
    entries.push({
      ...activeDetails,
      status: isCurrentlyInInternship ? "Ongoing" : "Completed",
      source: "Manual",
    });
  }

  // Fallback for placement-drive internships recorded only under placement.placedInfo
  if (entries.length === 0) {
    const placedInfo = student?.placement?.placedInfo || secondaryStudent?.placement?.placedInfo;
    if (
      placedInfo?.companyName &&
      String(placedInfo.jobType || "").trim().toLowerCase() === "internship"
    ) {
      entries.push({
        companyName: placedInfo.companyName,
        position: placedInfo.jobProfile || "Intern",
        location: placedInfo.location || "—",
        internshipType: Number(placedInfo.salary) > 0 ? "Paid" : "Unpaid",
        stipend: placedInfo.salary ? String(placedInfo.salary) : "",
        startDate: placedInfo.joiningDate || placedInfo.placedDate || null,
        endDate: null,
        status: isCurrentlyInInternship ? "Ongoing" : "Completed",
        source: "Placement Drive",
      });
    }
  }

  // Sort most recent first (Ongoing first, then latest startDate / markedAt / revertedAt)
  entries.sort((a, b) => {
    if (a.status === "Ongoing" && b.status !== "Ongoing") return -1;
    if (b.status === "Ongoing" && a.status !== "Ongoing") return 1;
    const da = new Date(a.revertedAt || a.endDate || a.startDate || a.markedAt || 0).getTime();
    const db = new Date(b.revertedAt || b.endDate || b.startDate || b.markedAt || 0).getTime();
    return db - da;
  });

  return entries;
};
