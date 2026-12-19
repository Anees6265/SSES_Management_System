const StudentReportCard = require('../../models/student/studentReportCard');
const Student = require('../../models/student/Student');
const mongoose = require('mongoose');
const { generateStudentFeedback } = require('../../services/reportAiService');

const canAccessStudentRecord = async (req, studentId) => {
  if (!req.allowedSubDeptIds) return { allowed: true };
  if (!mongoose.Types.ObjectId.isValid(studentId)) return { allowed: false, status: 400, message: 'Invalid student ID' };
  const student = await Student.findById(studentId).select('subDepartmentId').lean();
  if (!student) return { allowed: false, status: 404, message: 'Student not found' };
  const allowedIds = req.allowedSubDeptIds.map(String);
  if (!student.subDepartmentId || !allowedIds.includes(String(student.subDepartmentId))) {
    return { allowed: false, status: 403, message: 'Access Denied: Student belongs to another department' };
  }
  return { allowed: true };
};

const calcSoftSkillMarks = (softSkills) => {
  let total = 0;
  if (softSkills?.categories?.length > 0) {
    softSkills.categories = softSkills.categories.map((cat) => {
      const subcategories = Array.isArray(cat?.subcategories) ? cat.subcategories : [];
      const checked = subcategories.filter((s) => s.value === true).length;
      const score = Math.round((checked / (subcategories.length || 1)) * (cat?.maxMarks || 10));
      total += score;
      return { ...cat, score };
    });
  }
  return total;
};

const calcDisciplineMarks = (discipline) => {
  let total = 0;
  if (discipline?.categories?.length > 0) {
    discipline.categories = discipline.categories.map((cat) => {
      const subcategories = Array.isArray(cat?.subcategories) ? cat.subcategories : [];
      const checked = subcategories.filter((s) => s.value === true).length;
      const score = Math.round((checked / (subcategories.length || 1)) * (cat?.maxMarks || 10));
      total += score;
      return { ...cat, score };
    });
  }
  return total;
};

const syncReportCardLive = async (studentId, reportCard) => {
  try {
    const Student = mongoose.models.Student || require("../../models/student/Student");
    const StudentTask = mongoose.models.StudentTask || require("../../models/syllabus/StudentTask");
    const Level = mongoose.models.Level || require("../../models/department/Level");
    const SubLevel = mongoose.models.SubLevel || require("../../models/department/SubLevel");

    const student = await Student.findById(studentId);
    if (!student) return;

    // Get all sub-levels of this student's sub-department
    const allDeptLevels = await Level.find({ subDepartmentId: student.subDepartmentId, isActive: true }).sort({ order: 1 });
    const allDeptLevelIds = allDeptLevels.map(l => l._id);
    const allDeptSubLevels = await SubLevel.find({ levelId: { $in: allDeptLevelIds }, isActive: true }).lean();

    allDeptSubLevels.sort((a, b) => {
      const lvlA = allDeptLevels.find(l => l._id.toString() === a.levelId.toString());
      const lvlB = allDeptLevels.find(l => l._id.toString() === b.levelId.toString());
      if (lvlA && lvlB && lvlA.order !== lvlB.order) {
        return lvlA.order - lvlB.order;
      }
      return a.order - b.order;
    });

    const LEVEL_STEPS = allDeptSubLevels.map(sl => sl.name.trim().toUpperCase());
    const currentSubLevel = await SubLevel.findById(student.currentSubLevelId);
    if (!currentSubLevel) return;
    const currentSubName = (currentSubLevel.name || "").trim().toUpperCase();
    const currentIdx = LEVEL_STEPS.indexOf(currentSubName);

    // 1. Re-calculate "Level Progress"
    let levelProgressSec = reportCard.dynamicSections.find(
      (s) => s.sectionName === "Level Progress" || s.sectionType === "LevelProgressTable"
    );
    if (!levelProgressSec) {
      levelProgressSec = {
        sectionName: "Level Progress",
        sectionType: "LevelProgressTable",
        items: []
      };
      reportCard.dynamicSections.push(levelProgressSec);
    }

    const levelProgressItemsMap = new Map();
    if (levelProgressSec.items && levelProgressSec.items.length > 0) {
      levelProgressSec.items.forEach(item => {
        levelProgressItemsMap.set(item.itemName.trim().toUpperCase(), item);
      });
    }

    for (let idx = 0; idx < allDeptSubLevels.length; idx++) {
      const sl = allDeptSubLevels[idx];
      const slName = (sl.name || "").trim().toUpperCase();
      const lvl = allDeptLevels.find(l => l._id.toString() === sl.levelId.toString());
      const lvlOrder = lvl?.order || 1;

      if (idx < currentIdx) {
        const prevTasks = await StudentTask.find({ studentId, subLevelId: sl._id, isActive: true });
        const completedTasks = prevTasks.filter(t => t.status === "completed");
        const completedWithMarks = completedTasks.filter(t => typeof t.marks === "number");
        const averageMarks = completedWithMarks.length > 0
          ? Number((completedWithMarks.reduce((sum, t) => sum + t.marks, 0) / completedWithMarks.length).toFixed(2))
          : 0;
        const percent = prevTasks.length > 0 ? Math.round((completedTasks.length / prevTasks.length) * 100) : 100;
        const rating = averageMarks > 0 ? averageMarks.toFixed(2) : "—";

        levelProgressItemsMap.set(slName, {
          itemName: sl.name,
          value: "Completed",
          score: percent,
          remark: rating,
          maxMarks: lvlOrder
        });
      } else if (idx === currentIdx) {
        const currTasks = await StudentTask.find({ studentId, subLevelId: sl._id, isActive: true });
        const completedTasks = currTasks.filter(t => t.status === "completed");
        const completedWithMarks = completedTasks.filter(t => typeof t.marks === "number");
        const averageMarks = completedWithMarks.length > 0
          ? Number((completedWithMarks.reduce((sum, t) => sum + t.marks, 0) / completedWithMarks.length).toFixed(2))
          : 0;
        const percent = currTasks.length > 0 ? Math.round((completedTasks.length / currTasks.length) * 100) : 0;
        const rating = averageMarks > 0 ? averageMarks.toFixed(2) : "—";

        levelProgressItemsMap.set(slName, {
          itemName: sl.name,
          value: "Current",
          score: percent,
          remark: rating,
          maxMarks: lvlOrder
        });
      } else {
        levelProgressItemsMap.set(slName, {
          itemName: sl.name,
          value: "Upcoming",
          score: 0,
          remark: "—",
          maxMarks: lvlOrder
        });
      }
    }

    const sortedLpItems = [];
    allDeptSubLevels.forEach(sl => {
      const nameKey = (sl.name || "").trim().toUpperCase();
      if (levelProgressItemsMap.has(nameKey)) {
        sortedLpItems.push(levelProgressItemsMap.get(nameKey));
      }
    });
    levelProgressSec.items = sortedLpItems;

    // 2. Re-calculate "Subject-wise Performance"
    const tasks = await StudentTask.find({ studentId, isActive: true })
      .populate("subLevelId", "name")
      .sort({ assignedAt: 1, createdAt: 1, _id: 1 });

    if (tasks.length > 0) {
      const grouped = {};
      tasks.forEach(t => {
        const subLevelName = t.subLevelId?.name || "";
        const key = subLevelName ? `${t.subjectName || "Other"} (${subLevelName})` : (t.subjectName || "Other");
        if (!grouped[key]) grouped[key] = { tasks: [] };
        grouped[key].tasks.push(t);
      });

      let subjectPerformanceSec = reportCard.dynamicSections.find(
        (s) => s.sectionName === "Subject-wise Performance" || s.sectionType === "SubjectPerformanceTable"
      );

      if (!subjectPerformanceSec) {
        subjectPerformanceSec = {
          sectionName: "Subject-wise Performance",
          sectionType: "SubjectPerformanceTable",
          items: []
        };
        reportCard.dynamicSections.push(subjectPerformanceSec);
      }

      const isSoftSkillSubject = (name = "") => {
        const clean = name.toLowerCase().replace(/[^a-z0-9]/g, "");
        return clean.includes("softskill") || clean.includes("communicationskill") || clean.includes("personalitydevelopment");
      };

      const softTasks = tasks.filter(t => isSoftSkillSubject(t.subjectName));

      const subjectItems = [];
      Object.keys(grouped).forEach(subjectName => {
        if (subjectName.trim() === "" || subjectName.toLowerCase() === "other" || subjectName.toLowerCase().startsWith("other")) return;
        if (softTasks.length > 0 && isSoftSkillSubject(subjectName)) return;

        const subjectTasks = grouped[subjectName].tasks || [];
        const totalTasks = subjectTasks.length;
        if (totalTasks === 0) return;

        const completedTasks = subjectTasks.filter(t => t.status === "completed");
        const completedCount = completedTasks.length;

        const completedWithMarks = completedTasks.filter(t => typeof t.marks === "number");
        const averageMarks = completedWithMarks.length > 0
          ? Number((completedWithMarks.reduce((sum, t) => sum + t.marks, 0) / completedWithMarks.length).toFixed(2))
          : 0;

        let performanceLevel = "Not Started";
        if (completedCount === 0) {
          performanceLevel = "Not Started";
        } else if (completedWithMarks.length === 0) {
          performanceLevel = "Pending Evaluation";
        } else if (averageMarks >= 4.5) {
          performanceLevel = "Outstanding";
        } else if (averageMarks >= 4.0) {
          performanceLevel = "Excellent";
        } else if (averageMarks >= 3.5) {
          performanceLevel = "Very Good";
        } else if (averageMarks >= 3.0) {
          performanceLevel = "Good";
        } else if (averageMarks >= 2.5) {
          performanceLevel = "Average";
        } else {
          performanceLevel = "Needs Improvement";
        }

        const ratingStr = averageMarks > 0 ? averageMarks.toFixed(2) : "—";

        subjectItems.push({
          itemName: subjectName,
          value: performanceLevel,
          maxMarks: totalTasks,
          score: completedCount,
          remark: ratingStr
        });
      });

      subjectItems.sort((a, b) => a.itemName.localeCompare(b.itemName));
      subjectPerformanceSec.items = subjectItems;

      // 3. Re-calculate "SoftSkillsRating" if Soft Skills tasks exist
      if (softTasks.length > 0) {
        const topicMap = {};
        softTasks.forEach(t => {
          const topic = (t.topicName || "General Topics").trim();
          if (!topicMap[topic]) topicMap[topic] = [];
          topicMap[topic].push(t);
        });

        const softItems = Object.keys(topicMap).map(topicName => {
          const tTasks = topicMap[topicName];
          const total = tTasks.length;
          const completed = tTasks.filter(t => t.status === "completed").length;
          const inProgress = tTasks.filter(t => t.status === "inProgress").length;
          const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

          let scoreSum = 0;
          let gradedCount = 0;
          tTasks.forEach(t => {
            if (t.status === "completed" && typeof t.marks === "number" && t.marks >= 0) {
              const max = t.maxMarks || 5;
              scoreSum += (t.marks / max) * 5;
              gradedCount++;
            }
          });

          let rating = 0;
          if (gradedCount > 0) {
            rating = Number((scoreSum / gradedCount).toFixed(1));
          } else if (completed > 0) {
            rating = Number(Math.min(5, Math.max(1, (completed / total) * 5)).toFixed(1));
          } else {
            rating = 0;
          }

          let remark = "Not Started";
          if (completed === 0 && inProgress === 0) {
            remark = "Not Started";
          } else if (completed === 0 && inProgress > 0) {
            remark = "In Progress";
          } else if (completed > 0 && gradedCount === 0) {
            remark = "Pending Evaluation";
          } else if (rating >= 4.5 || pct >= 90) {
            remark = "Outstanding";
          } else if (rating >= 4.0 || pct >= 75) {
            remark = "Excellent";
          } else if (rating >= 3.5 || pct >= 60) {
            remark = "Very Good";
          } else if (rating >= 3.0 || pct >= 50) {
            remark = "Good";
          } else if (rating >= 2.5) {
            remark = "Average";
          } else {
            remark = "Needs Improvement";
          }

          return {
            itemName: topicName,
            value: rating,
            maxMarks: 5,
            score: completed,
            totalTasks: total,
            completedTasks: completed,
            completionPercentage: pct,
            remark: remark,
            isFromSyllabus: true
          };
        });

        let softSkillsSec = reportCard.dynamicSections.find(
          (s) => s.sectionName === "Soft Skills & Behavioural Evaluation" || s.sectionType === "SoftSkillsRating"
        );

        if (!softSkillsSec) {
          softSkillsSec = {
            sectionName: "Soft Skills & Behavioural Evaluation",
            sectionType: "SoftSkillsRating",
            subjectName: softTasks[0]?.subjectName || "Soft Skills",
            hasSyllabusTasks: true,
            items: softItems
          };
          reportCard.dynamicSections.push(softSkillsSec);
        } else {
          softSkillsSec.hasSyllabusTasks = true;
          softSkillsSec.subjectName = softTasks[0]?.subjectName || "Soft Skills";
          softSkillsSec.items = softItems;
        }
      }
    }

    await StudentReportCard.updateOne(
      { _id: reportCard._id },
      { $set: { dynamicSections: reportCard.dynamicSections } }
    );
  } catch (err) {
    console.error("Error in syncReportCardLive:", err);
  }
};

const resolveEvaluatorName = async (reqUser, bodyName) => {
  if (reqUser?.name && typeof reqUser.name === 'string' && reqUser.name.trim() && reqUser.name.trim().toLowerCase() !== 'system') {
    return reqUser.name.trim();
  }
  if (reqUser?.id) {
    try {
      const User = mongoose.model("User");
      const u = await User.findById(reqUser.id).select("name");
      if (u?.name && u.name.trim() && u.name.trim().toLowerCase() !== 'system') {
        return u.name.trim();
      }
    } catch (e) {
      // ignore
    }
  }
  if (bodyName && typeof bodyName === 'string' && bodyName.trim() && bodyName.trim().toLowerCase() !== 'system') {
    return bodyName.trim();
  }
  return "Faculty Evaluator";
};

const normalizeDynamicSections = (sections) => {
  if (!Array.isArray(sections)) return sections;
  const deduped = [];
  const typeIndexMap = new Map();

  sections.forEach((sec) => {
    if (!sec || typeof sec !== 'object') return;
    const sectionName = String(sec.sectionName || '').trim();
    const sectionType = String(sec.sectionType || '').trim();
    if (!sectionName || !sectionType) return;

    const cleanItems = Array.isArray(sec.items)
      ? sec.items
          .filter((item) => item && String(item.itemName || '').trim() !== '')
          .map((item) => {
            const cleanItem = {
              itemName: String(item.itemName).trim(),
              value:
                sectionType === 'InterviewRating' || sectionType === 'SoftSkillsRating'
                  ? (item.value === '' || item.value === null || item.value === undefined
                      ? 0
                      : Number(item.value) || 0)
                  : item.value,
            };
            if (item.maxMarks !== undefined) cleanItem.maxMarks = Number(item.maxMarks) || 0;
            if (item.score !== undefined) cleanItem.score = Number(item.score) || 0;
            if (item.totalTasks !== undefined) cleanItem.totalTasks = Number(item.totalTasks) || 0;
            if (item.completedTasks !== undefined) cleanItem.completedTasks = Number(item.completedTasks) || 0;
            if (item.completionPercentage !== undefined) {
              cleanItem.completionPercentage = Number(item.completionPercentage) || 0;
            }
            if (item.remark !== undefined) cleanItem.remark = String(item.remark);
            if (item.isFromSyllabus !== undefined) cleanItem.isFromSyllabus = Boolean(item.isFromSyllabus);
            return cleanItem;
          })
      : [];

    const normalizedSection = {
      sectionName,
      sectionType,
      ...(sec.subjectName !== undefined ? { subjectName: sec.subjectName } : {}),
      ...(sec.hasSyllabusTasks !== undefined ? { hasSyllabusTasks: Boolean(sec.hasSyllabusTasks) } : {}),
      items: cleanItems,
    };

    if (typeIndexMap.has(sectionType)) {
      const existingIdx = typeIndexMap.get(sectionType);
      if (cleanItems.length > 0 || deduped[existingIdx].items.length === 0) {
        deduped[existingIdx] = normalizedSection;
      }
    } else {
      typeIndexMap.set(sectionType, deduped.length);
      deduped.push(normalizedSection);
    }
  });

  return deduped;
};

exports.saveStudentReportCard = async (req, res) => {
  try {
    const {
      studentRef, batchYear, generatedByName,
      softSkills, discipline, technicalSkills,
      careerReadiness, academicPerformance, coCurricular,
      overallGrade, facultyRemark, isFinalReport,
      templateType, dynamicSections,
    } = req.body;

    const normalizedDynamicSections = normalizeDynamicSections(dynamicSections);

    const access = await canAccessStudentRecord(req, studentRef);
    if (!access.allowed) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const totalSoftSkillMarks = calcSoftSkillMarks(softSkills);
    const totalDisciplineMarks = calcDisciplineMarks(discipline);

    const existingReport = await StudentReportCard.findOne({ studentRef }).select("_id").lean();
    const studentRecord = await Student.findById(studentRef).populate("sessionId");

    let resolvedBatchYear = batchYear;
    if (!resolvedBatchYear || !resolvedBatchYear.trim()) {
      resolvedBatchYear = studentRecord?.batchYear || studentRecord?.sessionId?.name || "2025–26";
    }

    let mergedCoCurricular = Array.isArray(coCurricular) ? [...coCurricular] : [];
    if (!existingReport && studentRecord?.documents?.length > 0) {
      const { getStudentUploadedCertificates } = require("../../utils/documentHelpers");
      const uploadedCerts = getStudentUploadedCertificates(studentRecord.documents);
      const existingTitles = new Set(
        mergedCoCurricular.map((c) => (c?.title || "").trim().toLowerCase())
      );
      uploadedCerts.forEach((cert) => {
        if (!existingTitles.has(cert.title.toLowerCase())) {
          mergedCoCurricular.push(cert);
        }
      });
    }

    const resolvedGeneratedByName = await resolveEvaluatorName(req.user, generatedByName);

    const reportCardData = {
      studentRef,
      batchYear: resolvedBatchYear,
      generatedByName: resolvedGeneratedByName,
      evaluatedAt: new Date(),
      softSkills: { ...softSkills, totalSoftSkillMarks },
      discipline: { ...discipline, totalDisciplineMarks },
      technicalSkills, careerReadiness, academicPerformance,
      coCurricular: mergedCoCurricular, overallGrade, facultyRemark, isFinalReport,
      templateType,
      ...(normalizedDynamicSections !== undefined ? { dynamicSections: normalizedDynamicSections } : {}),
    };

    const saved = await StudentReportCard.findOneAndUpdate(
      { studentRef },
      reportCardData,
      { new: true, upsert: true }
    );

    res.status(201).json({ success: true, message: 'Report card saved successfully', data: saved });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error while saving report card', error: error.message });
  }
};

exports.getStudentReportCard = async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID' });
    }

    const access = await canAccessStudentRecord(req, studentId);
    if (!access.allowed) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const reportCard = await StudentReportCard.findOne({ studentRef: studentId }).populate('studentRef', 'firstName lastName prkey fatherName motherName enrollmentNo course internshipHistory internshipDetails');
    if (!reportCard) {
      return res.status(200).json({ success: true, data: null, message: 'Report card not found for this student' });
    }

    if (!reportCard.generatedByName || reportCard.generatedByName.toLowerCase() === "system") {
      reportCard.generatedByName = "Faculty Evaluator";
    }

    // Sync live task performance
    await syncReportCardLive(studentId, reportCard);

    res.status(200).json({ success: true, data: reportCard });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
  }
};

exports.getStudentReportCardForEdit = async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: 'Invalid student ID' });
    }

    const access = await canAccessStudentRecord(req, studentId);
    if (!access.allowed) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const reportCard = await StudentReportCard.findOne({ studentRef: studentId });
    if (reportCard) {
      if (!reportCard.generatedByName || reportCard.generatedByName.toLowerCase() === "system") {
        reportCard.generatedByName = "Faculty Evaluator";
      }
      // Sync live task performance
      await syncReportCardLive(studentId, reportCard);
    }
    
    res.status(200).json({
      success: true,
      message: reportCard ? 'Report card data retrieved for editing' : 'No existing report card found',
      data: reportCard || null,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
  }
};

exports.getAllReportCards = async (req, res) => {
  try {
    const { batchYear, isFinalReport } = req.query;
    const filter = {};
    if (batchYear) filter.batchYear = batchYear;
    if (isFinalReport !== undefined) filter.isFinalReport = isFinalReport === 'true';

    if (req.allowedSubDeptIds) {
      const deptStudents = await Student.find({ subDepartmentId: { $in: req.allowedSubDeptIds } }).select('_id').lean();
      filter.studentRef = { $in: deptStudents.map((s) => s._id) };
    }

    const reportCards = await StudentReportCard.find(filter)
      .populate('studentRef', 'firstName lastName prkey fatherName motherName enrollmentNo course')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: reportCards.length, data: reportCards });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error', error: error.message });
  }
};

exports.updateStudentReportCard = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid report card ID' });
    }
    const existingReport = await StudentReportCard.findById(id).select('studentRef').lean();
    if (!existingReport) {
      return res.status(404).json({ success: false, message: 'Report card not found' });
    }
    const access = await canAccessStudentRecord(req, existingReport.studentRef);
    if (!access.allowed) {
      return res.status(access.status).json({ success: false, message: access.message });
    }
    const {
      softSkills, discipline, technicalSkills, careerReadiness,
      academicPerformance, coCurricular, overallGrade,
      facultyRemark, isFinalReport, generatedByName, batchYear,
      templateType, dynamicSections,
    } = req.body;

    const totalSoftSkillMarks = calcSoftSkillMarks(softSkills);
    const totalDisciplineMarks = calcDisciplineMarks(discipline);

    const normalizedDynamicSections = normalizeDynamicSections(dynamicSections);
    const resolvedGeneratedByName = await resolveEvaluatorName(req.user, generatedByName);

    const updatedData = {
      generatedByName: resolvedGeneratedByName, evaluatedAt: new Date(), batchYear, templateType,
      ...(normalizedDynamicSections !== undefined ? { dynamicSections: normalizedDynamicSections } : {}),
      ...(softSkills && { softSkills: { ...softSkills, totalSoftSkillMarks } }),
      ...(discipline && { discipline: { ...discipline, totalDisciplineMarks } }),
      technicalSkills, careerReadiness, academicPerformance,
      coCurricular, overallGrade, facultyRemark, isFinalReport,
    };

    Object.keys(updatedData).forEach((key) => updatedData[key] === undefined && delete updatedData[key]);

    const updated = await StudentReportCard.findOneAndUpdate(
      { _id: id },
      { $set: updatedData },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Report card not found' });
    }

    res.status(200).json({ success: true, message: 'Report card updated successfully', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Internal server error while updating report card', error: error.message });
  }
};

exports.generateAiFeedback = async (req, res) => {
  try {
    const {
      studentName,
      departmentName,
      course,
      levelProgress,
      subjectPerformance,
      softSkills,
      interviewRatings,
      careerReadiness,
      overallPerformance
    } = req.body;

    const feedback = await generateStudentFeedback({
      studentName,
      departmentName,
      course,
      levelProgress,
      subjectPerformance,
      softSkills,
      interviewRatings,
      careerReadiness,
      overallPerformance
    });

    res.status(200).json({
      success: true,
      message: "AI feedback generated successfully",
      data: feedback
    });
  } catch (error) {
    console.error("[generateAiFeedback] Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate AI feedback: " + error.message
    });
  }
};

exports.syncReportCardLive = syncReportCardLive;

