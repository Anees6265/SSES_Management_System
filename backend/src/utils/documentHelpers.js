const StudentReportCard = require("../models/student/studentReportCard");
const StudentPlacement = require("../models/placement/StudentPlacement");

const isResumeDocument = (title = "") => /(resume|\bcv\b)/i.test(String(title || "").trim());

const isCertificateDocument = (title = "") => /certif/i.test(String(title || "").trim());

const extractCloudinaryDestroyInfo = (fileURL = "", fileType = "") => {
  if (!fileURL || typeof fileURL !== "string" || !fileURL.includes("res.cloudinary.com")) {
    return null;
  }
  const resourceTypeMatch = fileURL.match(/\/(image|raw|video)\/upload\//i);
  const resourceType = resourceTypeMatch
    ? resourceTypeMatch[1].toLowerCase()
    : fileType === "pdf"
      ? "raw"
      : "image";

  const uploadSplit = fileURL.split(/\/upload\/(?:v\d+\/)?/i);
  if (uploadSplit.length < 2) return null;

  let publicId = decodeURIComponent(uploadSplit[1].split("?")[0]);
  if (resourceType !== "raw") {
    publicId = publicId.replace(/\.[a-z0-9]+$/i, "");
  }
  return publicId ? { publicId, resourceType } : null;
};

const destroyOldCloudinaryDocs = async (cloudinary, docs = [], excludeUrl = "") => {
  if (!cloudinary || !Array.isArray(docs) || docs.length === 0) return;
  for (const d of docs) {
    const url = d?.fileURL;
    if (!url || url === excludeUrl) continue;
    const info = extractCloudinaryDestroyInfo(url, d?.fileType);
    if (!info) continue;
    try {
      await cloudinary.uploader.destroy(info.publicId, { resource_type: info.resourceType });
      if (info.resourceType === "raw" && /\.[a-z0-9]+$/i.test(info.publicId)) {
        await cloudinary.uploader.destroy(info.publicId.replace(/\.[a-z0-9]+$/i, ""), { resource_type: "raw" });
      }
    } catch (_) {
      // Non-fatal: DB state remains authoritative even if Cloudinary cleanup fails
    }
  }
};

/**
 * Removes previous Resume/CV entries from student.documents and syncs the latest resume URL
 * to Student, StudentPlacement, and any existing StudentReportCard.
 */
const replaceStudentResumeReferences = async ({ student, newResumeUrl, cloudinary }) => {
  if (!student) return;
  const oldResumeDocs = (student.documents || []).filter((d) => isResumeDocument(d?.title));
  const oldUrls = [...oldResumeDocs];
  if (student.resumeURL && !oldResumeDocs.some((d) => d?.fileURL === student.resumeURL)) {
    oldUrls.push({ fileURL: student.resumeURL, fileType: "pdf" });
  }

  student.documents = (student.documents || []).filter((d) => !isResumeDocument(d?.title));
  student.resumeURL = newResumeUrl || "";

  await destroyOldCloudinaryDocs(cloudinary, oldUrls, newResumeUrl);

  try {
    await StudentPlacement.updateMany(
      { studentId: student._id },
      { $set: { resumeURL: newResumeUrl || "" } }
    );
  } catch (err) {
    console.error("[documentHelpers] StudentPlacement resume sync error:", err.message);
  }

  if (newResumeUrl) {
    try {
      const reportCard = await StudentReportCard.findOne({ studentRef: student._id });
      if (reportCard) {
        if (!reportCard.careerReadiness) reportCard.careerReadiness = {};
        reportCard.careerReadiness.resumeStatus = "Uploaded";

        const careerSec = (reportCard.dynamicSections || []).find(
          (s) => s.sectionType === "CareerStatus"
        );
        if (careerSec && Array.isArray(careerSec.items)) {
          const resumeItem = careerSec.items.find((it) =>
            (it.itemName || "").toLowerCase().includes("resume")
          );
          if (resumeItem) resumeItem.value = "Created";
        }
        await reportCard.save();
      }
    } catch (err) {
      console.error("[documentHelpers] ReportCard resume sync error:", err.message);
    }
  }
};

/**
 * Adds or updates an uploaded certificate in the student's existing StudentReportCard.coCurricular list.
 */
const syncCertificateToReportCard = async (studentId, doc) => {
  if (!studentId || !doc?.title || !isCertificateDocument(doc.title)) return null;
  try {
    const reportCard = await StudentReportCard.findOne({ studentRef: studentId });
    if (!reportCard) return null;

    const cleanTitle = doc.title.trim();
    const cleanRemark = (doc.remark || "").trim();
    const existingList = Array.isArray(reportCard.coCurricular) ? reportCard.coCurricular : [];
    const existingIdx = existingList.findIndex(
      (item) => (item?.title || "").trim().toLowerCase() === cleanTitle.toLowerCase()
    );

    if (existingIdx !== -1) {
      if (cleanRemark) {
        existingList[existingIdx].remark = cleanRemark;
      }
      if (!existingList[existingIdx].category) {
        existingList[existingIdx].category = "Certification";
      }
    } else {
      existingList.push({
        category: "Certification",
        title: cleanTitle,
        remark: cleanRemark,
      });
    }

    reportCard.coCurricular = existingList;
    await reportCard.save();
    return reportCard;
  } catch (err) {
    console.error("[documentHelpers] syncCertificateToReportCard error:", err.message);
    return null;
  }
};

/**
 * Extracts deduplicated certificates from student.documents for report card seeding.
 */
const getStudentUploadedCertificates = (documents = []) => {
  const seen = new Map();
  for (const d of documents || []) {
    if (!isCertificateDocument(d?.title)) continue;
    const cleanTitle = String(d.title).trim();
    if (!cleanTitle) continue;
    seen.set(cleanTitle.toLowerCase(), {
      category: "Certification",
      title: cleanTitle,
      remark: (d.remark || "").trim(),
    });
  }
  return Array.from(seen.values());
};

module.exports = {
  isResumeDocument,
  isCertificateDocument,
  replaceStudentResumeReferences,
  syncCertificateToReportCard,
  getStudentUploadedCertificates,
};
