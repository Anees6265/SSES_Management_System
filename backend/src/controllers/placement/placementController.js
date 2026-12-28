const mongoose = require("mongoose");
const Student = require("../../models/student/Student");
const StudentPlacement = require("../../models/placement/StudentPlacement");
const Company = require("../../models/company/company");
const PlacementDrive = require("../../models/placement/PlacementDrive");
const PlacementInterview = require("../../models/placement/PlacementInterview");
const cloudinary = require("../../config/cloudinaryConfig");
const { withTransaction } = require("../../utils/withTransaction");
const { recordOngoingInternship, closeOngoingInternship } = require("../../utils/internshipHistoryHelper");

// ── Helper: normalize salary input (LPA or INR) to annual INR ──
const normalizeSalaryToAnnualINR = (value) => {
  if (value === null || value === undefined || value === "") return 0;
  const num =
    typeof value === "number"
      ? value
      : Number((String(value).replace(/,/g, "").replace(/₹/g, "").replace(/lpa/gi, "").match(/-?\d+(\.\d+)?/) || [])[0]);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return num < 1000 ? Math.round(num * 100000) : num;
};

// ── Helper: build placement filter respecting dept access ────
const placementFilter = (req, extra = {}) => ({
  ...(req.subDeptFilter || {}),
  ...extra,
});

// 0. GET READY STUDENTS
exports.getReadyStudents = async (req, res) => {
  try {
    const { status, technology, search, subDepartmentId } = req.query;

    const queryFilter = {};
    if (subDepartmentId) {
      queryFilter.subDepartmentId = subDepartmentId;
    }

    if (status === "Ready for Placement") {
      queryFilter.readinessStatus = { $in: ["Ready", "Ready for Placement"] };
    } else if (status === "Ready for Drive") {
      queryFilter.readinessStatus = { $in: ["Ready for Interview", "Ready for Drive"] };
    } else if (status === "Interview") {
      queryFilter["PlacementinterviewRecord.status"] = { $in: ["Scheduled", "Ongoing"] };
    } else if (status === "Selected") {
      queryFilter["PlacementinterviewRecord.status"] = "Selected";
      queryFilter.placedInfo = null;
    } else if (status === "Placed") {
      queryFilter.$or = [{ placedInfo: { $ne: null } }, { readinessStatus: "Placed" }];
    } else if (!status || status === "all") {
      queryFilter.readinessStatus = { $in: ["Ready", "Ready for Interview", "Ready for Placement", "Ready for Drive"] };
    } else {
      queryFilter.readinessStatus = status;
    }

    const filter = placementFilter(req, queryFilter);

    const placements = await StudentPlacement.find(filter)
      .populate({
        path: "studentId",
        select: "firstName lastName prkey course studentMobile image track email status twoFactorEnabled currentLevelId currentSubLevelId sessionId documents",
        populate: [
          { path: "currentLevelId", select: "name order" },
          { path: "currentSubLevelId", select: "name order" },
          { path: "sessionId", select: "name" }
        ]
      })
      .populate("PlacementinterviewRecord.companyRef", "companyName location hrDetails hrEmail hrContact")
      .lean();

    let data = placements
      .filter((p) => p.studentId && p.studentId.status !== "Internship" && p.readinessStatus !== "Internship")
      .map((p) => {
        let stdStatus = p.readinessStatus;
        if (p.placedInfo || stdStatus === "Placed") {
          stdStatus = "Placed";
        } else if (stdStatus === "Ready") {
          stdStatus = "Ready for Placement";
        } else if (stdStatus === "Ready for Interview") {
          stdStatus = "Ready for Drive";
        }

        return {
          _id: p.studentId._id,
          studentId: p.studentId._id,
          firstName: p.studentId.firstName,
          lastName: p.studentId.lastName,
          prkey: p.studentId.prkey,
          course: p.studentId.course,
          studentMobile: p.studentId.studentMobile,
          email: p.studentId.email,
          image: p.studentId.image,
          technology: (
            (Array.isArray(p.studentId.technologies) && p.studentId.technologies.filter(Boolean).length > 0)
              ? p.studentId.technologies.filter(Boolean).join(" | ")
              : (Array.isArray(p.studentId.technology) && p.studentId.technology.filter(Boolean).length > 0)
                ? p.studentId.technology.filter(Boolean).join(" | ")
                : (p.studentId.techno || p.studentId.technology || p.studentId.track || "Technology Not Updated")
          ),
          techno: p.studentId.techno || p.studentId.technology || p.studentId.track || "",
          track: p.studentId.track || "",
          status: p.studentId.status || "Active",
          studentStatus: p.studentId.status || "Active",

          currentLevel: p.studentId.currentLevelId?.name || "—",
          currentSubLevel: p.studentId.currentSubLevelId?.name || "—",
          sessionName: p.studentId.sessionId?.name || "—",
          readinessStatus: stdStatus,
          rawReadinessStatus: p.readinessStatus,
          resumeURL: p.resumeURL || p.studentId.documents?.find((d) => (d.title || "").toLowerCase().includes("resume") || d.fileType === "pdf")?.fileURL || "",
          hasResume: Boolean(p.resumeURL || p.studentId.documents?.some((d) => (d.title || "").toLowerCase().includes("resume"))),
          PlacementinterviewRecord: (p.PlacementinterviewRecord || []).map((r) => ({
            ...r,
            companyName: r.companyRef?.companyName || r.companyName || "—",
            location: r.companyRef?.location || r.location || "—",
            interviewDate: r.scheduleDate || r.interviewDate,
            scheduleDate: r.scheduleDate || r.interviewDate,
            result: r.status || r.result || "Pending",
            status: r.status || r.result || "Pending",
            remark: r.statusRemark || r.remark || "",
            statusRemark: r.statusRemark || r.remark || "",
          })),
          interviewRecord: (p.PlacementinterviewRecord || []).map((r) => ({
            ...r,
            companyName: r.companyRef?.companyName || r.companyName || "—",
            location: r.companyRef?.location || r.location || "—",
            interviewDate: r.scheduleDate || r.interviewDate,
            scheduleDate: r.scheduleDate || r.interviewDate,
            result: r.status || r.result || "Pending",
            status: r.status || r.result || "Pending",
            remark: r.statusRemark || r.remark || "",
            statusRemark: r.statusRemark || r.remark || "",
          })),
          placedInfo: p.placedInfo,
        };
      });

    // Technology filter
    if (technology && technology !== "All") {
      data = data.filter((d) => (d.technology || "").toLowerCase().includes(technology.toLowerCase()));
    }

    // Search filter
    if (search) {
      const q = search.toLowerCase();
      data = data.filter(
        (d) =>
          `${d.firstName} ${d.lastName}`.toLowerCase().includes(q) ||
          d.prkey?.toLowerCase().includes(q) ||
          d.studentMobile?.includes(q) ||
          d.technology?.toLowerCase().includes(q)
      );
    }

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 1. CREATE/SCHEDULE INTERVIEW
exports.createInterview = async (req, res) => {
  try {
    const studentId = req.params.id;
    const { companyName, hrEmail, hrContact, location, jobProfile, scheduleDate } = req.body;

    if (!companyName || !hrEmail || !location || !jobProfile || !scheduleDate) {
      return res.status(400).json({
        message: "Missing required fields: companyName, hrEmail, location, jobProfile, scheduleDate",
      });
    }

    const placement = await StudentPlacement.findOne(
      placementFilter(req, { studentId })
    );
    if (!placement || !["Ready", "Ready for Interview", "Ready for Placement", "Ready for Drive"].includes(placement.readinessStatus)) {
      return res.status(400).json({ message: "Student not ready for placement or access denied" });
    }

    let company = await Company.findOne({ companyName });
    if (!company) {
      company = new Company({ companyName, hrEmail, hrContact: hrContact || "", location });
      await company.save();
    } else {
      company.hrEmail = hrEmail;
      company.hrContact = hrContact || company.hrContact;
      company.location = location;
      await company.save();
    }

    const newInterview = {
      companyRef: company._id,
      jobProfile,
      status: "Scheduled",
      scheduleDate: new Date(scheduleDate),
      rounds: [],
    };

    placement.PlacementinterviewRecord.push(newInterview);
    await placement.save();

    try {
      const { createNotification } = require("../../services/notificationService");
      createNotification({
        title: "Interview Scheduled",
        message: `Interview scheduled with ${company.companyName}${jobProfile ? ` for ${jobProfile}` : ""}.`,
        type: "info",
        category: "placement",
        studentId: req.params.id,
        recipientRole: "student",
        actorId: req.user?.id || req.user?._id || null,
        actorName: req.user?.name || "",
        actorRole: req.user?.role || "",
        metadata: { companyName: company.companyName, jobProfile, scheduleDate },
      }).catch((err) => console.error("Interview notification error:", err));
    } catch (notifErr) {
      console.error("Failed to trigger interview notification:", notifErr);
    }

    res.status(201).json({
      success: true,
      message: "Interview scheduled successfully",
      data: { interview: newInterview, company },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 2. UPDATE INTERVIEW STATUS
exports.updateInterviewStatus = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const { status, result, remark, statusRemark, rescheduleDate } = req.body;

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const newStatus = status || result;
    if (newStatus) {
      interview.status = newStatus;
    }
    const newRemark = remark !== undefined ? remark : statusRemark;
    if (newRemark !== undefined) {
      interview.statusRemark = newRemark;
    }
    if (newStatus === "Rescheduled" && rescheduleDate) {
      interview.rescheduleDate = new Date(rescheduleDate);
    }

    await placement.save();
    res.json({ success: true, message: "Interview status updated", data: interview });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

const StudentEventLog = require("../../models/student/StudentEventLog");

// ── Helper: Audit Logging for Placement Actions ───────────────
const logPlacementEvent = async ({ studentId, action, title, description, meta, req }) => {
  try {
    if (!studentId) return;
    await StudentEventLog.create({
      studentId,
      type: "placement",
      action,
      title,
      description: description || "",
      meta: meta || {},
      createdBy: req?.user?._id || null,
      createdByName: req?.user?.name || req?.user?.email || "Placement Officer",
      createdByRole: req?.user?.role || "placement_officer"
    });
  } catch (err) {
    console.error("Failed to log placement audit event:", err);
  }
};

// 3. ADD INTERVIEW ROUND (Enforces Sequential Round Rule)
exports.addInterviewRound = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const { roundName, date, time, mode, feedback, result, interviewer, location } = req.body;

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    // Sequential Round Validation Rule: Cannot add round if previous round was failed/rejected
    if (interview.rounds && interview.rounds.length > 0) {
      const prevRound = interview.rounds[interview.rounds.length - 1];
      const isPrevFailed = prevRound.result === "Not Cleared" || prevRound.result === "Failed" || prevRound.result === "Rejected";

      if (isPrevFailed) {
        return res.status(400).json({
          success: false,
          message: `Cannot schedule ${roundName || "next round"}. Candidate did not clear previous round (${prevRound.roundName}).`
        });
      }
    }

    const newRoundNumber = (interview.rounds?.length || 0) + 1;
    const finalRoundName = roundName || `Round ${newRoundNumber}`;

    const newRound = {
      roundName: finalRoundName,
      date: new Date(date || Date.now()),
      time: time || "",
      mode: mode || "Offline",
      interviewer: interviewer || "",
      location: location || "",
      feedback: feedback || "",
      status: "Scheduled",
      result: result || "Pending",
    };

    interview.rounds.push(newRound);
    interview.status = "Scheduled";
    await placement.save();

    // Log Activity Audit Event
    await logPlacementEvent({
      studentId: placement.studentId,
      action: "Round Scheduled",
      title: `${finalRoundName} Scheduled`,
      description: `${finalRoundName} for ${interview.companyName || 'Company'} scheduled for ${new Date(date || Date.now()).toLocaleDateString()} at ${time || 'TBD'}`,
      meta: {
        company: interview.companyName || "Company",
        round: finalRoundName,
        date: date || new Date(),
        time,
        mode
      },
      req
    });

    res.json({ success: true, message: `${finalRoundName} scheduled successfully`, data: newRound });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 3b. MARK INTERVIEW / ROUND AS CONDUCTED
exports.markInterviewConducted = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const {
      roundId,
      actualDate,
      conductedDate,
      actualTime,
      conductedTime,
      interviewer,
      remarks,
      conductedRemarks,
    } = req.body;

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    let targetRound = null;
    if (roundId) {
      targetRound = interview.rounds.id(roundId);
    } else if (interview.rounds && interview.rounds.length > 0) {
      targetRound = interview.rounds[interview.rounds.length - 1];
    }

    const dateInput = actualDate || conductedDate;
    let conductedAt = new Date();
    if (dateInput) {
      const parsed = new Date(dateInput);
      if (!isNaN(parsed.getTime())) {
        conductedAt = parsed;
      }
    }

    const finalTime = actualTime || conductedTime || "";
    const finalRemarks = remarks || conductedRemarks || "";

    if (targetRound) {
      targetRound.status = "Conducted";
      targetRound.conductedDate = conductedAt;
      if (finalTime) targetRound.conductedTime = finalTime;
      if (interviewer) targetRound.interviewer = interviewer;
      if (finalRemarks) targetRound.conductedRemarks = finalRemarks;
    } else {
      // If no rounds exist yet, record initial Round 1 as Conducted
      if (!interview.rounds) interview.rounds = [];
      interview.rounds.push({
        roundName: "Round 1",
        roundType: "Technical",
        date: interview.scheduleDate || conductedAt,
        time: finalTime,
        mode: "Offline",
        interviewer: interviewer || "",
        status: "Conducted",
        conductedDate: conductedAt,
        conductedTime: finalTime,
        conductedRemarks: finalRemarks,
        result: "Pending",
      });
      targetRound = interview.rounds[interview.rounds.length - 1];
    }

    interview.status = "Conducted";
    interview.conductedDate = conductedAt;
    if (finalRemarks) interview.statusRemark = finalRemarks;

    await placement.save();

    // Log Activity Audit Event
    await logPlacementEvent({
      studentId: placement.studentId,
      action: "Interview Conducted",
      title: `Interview Conducted — ${targetRound ? targetRound.roundName : 'Round'}`,
      description: `Interview actually conducted on ${conductedAt.toLocaleDateString()} at ${finalTime || targetRound?.time || 'Scheduled Time'}. ${finalRemarks || ''}`,
      meta: {
        company: interview.companyName || "Company",
        round: targetRound ? targetRound.roundName : "Round 1",
        conductedDate: conductedAt,
        conductedTime: finalTime,
        interviewer
      },
      req
    });

    res.json({ success: true, message: "Interview marked as Conducted", data: interview });
  } catch (error) {
    console.error("markInterviewConducted error:", error);
    res.status(500).json({ success: false, message: error.message, error: error.message });
  }
};

// 4. RESCHEDULE INTERVIEW (Preserves Complete History)
exports.rescheduleInterview = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const { rescheduleDate, newDate, newTime, originalDate, originalTime, reason, rescheduledBy } = req.body;
    const dateValue = rescheduleDate || newDate;

    if (!dateValue) return res.status(400).json({ message: "rescheduleDate is required" });

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const prevDate = originalDate ? new Date(originalDate) : (interview.scheduleDate || new Date());
    const prevTime = originalTime || (interview.rounds?.[0]?.time || "");
    const updatedDate = new Date(dateValue);

    interview.status = "Rescheduled";
    interview.rescheduleDate = updatedDate;
    interview.scheduleDate = updatedDate;
    if (reason) interview.statusRemark = reason;

    if (interview.rounds && interview.rounds.length > 0) {
      const activeRound = interview.rounds[interview.rounds.length - 1];
      activeRound.status = "Rescheduled";
      activeRound.date = updatedDate;
      if (newTime) activeRound.time = newTime;

      if (!Array.isArray(activeRound.rescheduleHistory)) activeRound.rescheduleHistory = [];
      activeRound.rescheduleHistory.push({
        originalDate: prevDate,
        originalTime: prevTime,
        newDate: updatedDate,
        newTime: newTime || "",
        reason: reason || "Rescheduled by Placement Officer",
        rescheduledBy: req.user?.name || req.user?.email || rescheduledBy || "Placement Officer",
        updatedAt: new Date(),
      });
    }

    if (!Array.isArray(interview.rescheduleHistory)) {
      interview.rescheduleHistory = [];
    }

    interview.rescheduleHistory.push({
      originalDate: prevDate,
      originalTime: prevTime,
      newDate: updatedDate,
      newTime: newTime || "",
      reason: reason || "Rescheduled by Placement Officer",
      rescheduledBy: req.user?.name || req.user?.email || rescheduledBy || "Placement Officer",
      updatedAt: new Date(),
    });

    await placement.save();

    // Log Activity Audit Event
    await logPlacementEvent({
      studentId: placement.studentId,
      action: "Interview Rescheduled",
      title: "Interview Rescheduled",
      description: `Rescheduled from ${prevDate.toLocaleDateString()} to ${updatedDate.toLocaleDateString()}. Reason: ${reason || "Not specified"}`,
      meta: {
        company: interview.companyName || "Company",
        originalDate: prevDate,
        originalTime: prevTime,
        newDate: updatedDate,
        newTime,
        reason
      },
      req
    });

    res.json({ success: true, message: "Interview rescheduled successfully", data: interview });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 4b. CANCEL INTERVIEW
exports.cancelInterview = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const { reason, cancellationReason, statusRemark } = req.body;

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const finalReason = cancellationReason || reason || "Interview cancelled by Placement Officer";
    interview.status = "Cancelled";
    interview.cancellationReason = finalReason;
    interview.statusRemark = statusRemark || finalReason;
    await placement.save();

    // Log Activity Audit Event
    await logPlacementEvent({
      studentId: placement.studentId,
      action: "Interview Cancelled",
      title: "Interview Cancelled",
      description: `Cancelled. Reason: ${finalReason}`,
      meta: {
        company: interview.companyName || "Company",
        reason: finalReason
      },
      req
    });

    res.json({ success: true, message: "Interview cancelled successfully", data: interview });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 4c. UPDATE FINAL INTERVIEW RESULT / OFFER / JOINING (Requires Conducted State)
exports.updateFinalResult = async (req, res) => {
  try {
    const { studentId, interviewId } = req.params;
    const { status, roundResult, roundId, notJoiningReason, notJoiningRemarks, statusRemark, salary, salaryPackage, joiningDate } = req.body;

    const validStatuses = [
      "Scheduled", "Interview Scheduled",
      "Rescheduled", "Interview Rescheduled",
      "Conducted", "Interview Conducted",
      "Result Pending",
      "Ongoing", "Interview In Progress",
      "Selected", "Not Selected",
      "Offer Received", "Offer Accepted", "Offer Declined",
      "Did Not Join", "Placed", "Cancelled", "OnHold"
    ];

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Must be one of: ${validStatuses.join(", ")}` });
    }

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview record not found" });

    let activeRound = null;
    if (roundId) activeRound = interview.rounds.id(roundId);
    else if (interview.rounds && interview.rounds.length > 0) activeRound = interview.rounds[interview.rounds.length - 1];

    // If recording a result (e.g. Cleared, Selected, Placed, Not Selected), ensure activeRound is marked conducted
    if (activeRound) {
      if (!activeRound.conductedDate && activeRound.status !== "Conducted" && interview.status !== "Conducted") {
        activeRound.conductedDate = new Date();
      }
      if (roundResult) {
        activeRound.result = roundResult;
        activeRound.status = ["Cleared", "Passed"].includes(roundResult) ? "Cleared" : "Not Cleared";
      }
    }

    const finalStatus = status || (roundResult === "Cleared" ? "Ongoing" : roundResult === "Not Cleared" ? "Not Selected" : interview.status);
    interview.status = finalStatus;
    if (statusRemark) interview.statusRemark = statusRemark;
    if (!interview.conductedDate && ["Selected", "Placed", "Cleared"].includes(finalStatus)) {
      interview.conductedDate = new Date();
    }

    if (["Did Not Join", "Offer Declined"].includes(finalStatus)) {
      interview.notJoiningReason = notJoiningReason || "";
      interview.notJoiningRemarks = notJoiningRemarks || statusRemark || "";
    }

    let company = null;
    if (finalStatus === "Placed") {
      let companyRef = interview.companyRef;
      if (companyRef) {
        company = await Company.findById(companyRef);
      }
      if (!company) {
        const compName = interview.companyName || "Company";
        company = await Company.findOne({ companyName: compName });
        if (!company) {
          company = new Company({
            companyName: compName,
            headOffice: "Offline",
            location: "Offline",
            hrEmail: "",
            hrContact: ""
          });
          await company.save();
        }
        companyRef = company._id;
      }

      placement.placedInfo = {
        companyRef: companyRef,
        interviewRecordId: interview._id,
        companyName: company?.companyName || "Company",
        salary: normalizeSalaryToAnnualINR(salary ?? salaryPackage),
        location: company?.location || company?.headOffice || "Offline",
        jobProfile: interview.jobProfile || "Software Engineer",
        jobType: "Full-Time",
        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
        placedDate: new Date(),
      };
      const studentDoc = await Student.findById(studentId);
      if (studentDoc) {
        if (studentDoc.status === "Internship" || studentDoc.internshipDetails?.companyName) {
          await closeOngoingInternship(studentDoc, {
            targetStatus: "Converted to Placed",
            endDate: joiningDate ? new Date(joiningDate) : new Date(),
            revertedBy: req.user?._id || req.user?.id || null,
            revertedByName: req.user?.name || "",
          });
          studentDoc.internshipDetails = null;
          studentDoc.internshipFromLevelId = null;
          studentDoc.internshipFromSubLevelId = null;
          studentDoc.internshipFromSyllabusVersionId = null;
          studentDoc.internshipFromPlacementReadiness = null;
        }
        studentDoc.status = "Placed";
        await studentDoc.save();
      }
      placement.readinessStatus = "Placed";
    }

    await placement.save();

    // Log Activity Audit Event
    await logPlacementEvent({
      studentId: placement.studentId,
      action: "Result Recorded",
      title: `Result Recorded — ${roundResult || finalStatus}`,
      description: `Result for ${activeRound ? activeRound.roundName : 'Interview'}: ${roundResult || finalStatus}. ${statusRemark || ''}`,
      meta: {
        company: company?.companyName || interview.companyName || "Company",
        round: activeRound ? activeRound.roundName : "Round 1",
        result: roundResult || finalStatus,
        statusRemark
      },
      req
    });

    res.json({ success: true, message: `Interview status updated to "${finalStatus}" successfully`, data: interview });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 5. GET SELECTED STUDENTS
exports.getSelectedStudents = async (req, res) => {
  try {
    const filter = placementFilter(req, {
      "PlacementinterviewRecord.status": "Selected",
      placedInfo: null,
    });

    const placements = await StudentPlacement.find(filter)
      .populate("studentId", "firstName lastName prkey course studentMobile image status twoFactorEnabled")
      .populate("PlacementinterviewRecord.companyRef", "companyName location")
      .lean();

    const data = placements
      .filter((p) => p.studentId && p.studentId.status !== "Internship" && p.readinessStatus !== "Internship")
      .map((p) => ({
      _id: p.studentId?._id,
      firstName: p.studentId?.firstName,
      lastName: p.studentId?.lastName,
      name: p.studentId ? `${p.studentId.firstName} ${p.studentId.lastName}` : "—",
      prkey: p.studentId?.prkey,
      course: p.studentId?.course,
      studentMobile: p.studentId?.studentMobile,
      image: p.studentId?.image,
      status: p.studentId?.status || "Active",
      studentStatus: p.studentId?.status || "Active",
      readinessStatus: p.readinessStatus,
      selectedInterviews: p.PlacementinterviewRecord.filter((i) => i.status === "Selected"),
      PlacementinterviewRecord: p.PlacementinterviewRecord,
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 6. CONFIRM PLACEMENT
exports.confirmPlacement = async (req, res) => {
  try {
    const { studentId, companyName, salary, location, jobProfile, jobType = "Full-Time", joiningDate } = req.body;

    if (!studentId || !companyName || !salary || !location || !jobProfile) {
      return res.status(400).json({
        message: "Missing required fields: studentId, companyName, salary, location, jobProfile",
      });
    }

    // Pre-flight checks before opening transaction
    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      const student = await Student.findById(studentId);
      if (!student) return res.status(404).json({ message: "Student not found" });
      placement = new StudentPlacement({
        studentId,
        subDepartmentId: student.subDepartmentId,
        readinessStatus: "Not Ready",
      });
    }
    if (placement.placedInfo) return res.status(400).json({ message: "Student is already placed" });

    // Upload documents to Cloudinary BEFORE transaction — Cloudinary is external,
    // cannot be rolled back, so do it outside the DB transaction
    const { offerLetter, commitmentApplication } = req.body;
    let offerLetterURL = null;
    let applicationURL = null;

    const offerLetterFile = req.files?.offerLetterFile?.[0];
    const applicationFile = req.files?.applicationFile?.[0];

    if (offerLetterFile) {
      const b64 = Buffer.from(offerLetterFile.buffer).toString("base64");
      const dataURI = `data:${offerLetterFile.mimetype};base64,${b64}`;
      const r = await cloudinary.uploader.upload(dataURI, {
        folder: "placement-documents/offer-letters",
        resource_type: "auto",
        public_id: `${studentId}_offer_${Date.now()}`,
      });
      offerLetterURL = r.secure_url;
    } else if (offerLetter) {
      const r = await cloudinary.uploader.upload(offerLetter, {
        folder: "placement-documents/offer-letters",
        resource_type: "auto",
        public_id: `${studentId}_offer_${Date.now()}`,
      });
      offerLetterURL = r.secure_url;
    }

    if (applicationFile) {
      const b64 = Buffer.from(applicationFile.buffer).toString("base64");
      const dataURI = `data:${applicationFile.mimetype};base64,${b64}`;
      const r = await cloudinary.uploader.upload(dataURI, {
        folder: "placement-documents/applications",
        resource_type: "auto",
        public_id: `${studentId}_application_${Date.now()}`,
      });
      applicationURL = r.secure_url;
    } else if (commitmentApplication) {
      const r = await cloudinary.uploader.upload(commitmentApplication, {
        folder: "placement-documents/applications",
        resource_type: "auto",
        public_id: `${studentId}_application_${Date.now()}`,
      });
      applicationURL = r.secure_url;
    }

    // Resolve company and interview record
    const selectedInterview = placement.PlacementinterviewRecord.find(
      (i) => i.status === "Selected" && i.jobProfile === jobProfile
    );

    let companyRef;
    let interviewRecordId = null;

    if (selectedInterview) {
      companyRef = selectedInterview.companyRef;
      interviewRecordId = selectedInterview._id;
    } else {
      let company = await Company.findOne({ companyName });
      if (!company) {
        company = new Company({ companyName, headOffice: location, hrEmail: "", hrContact: "" });
        await company.save();
      }
      companyRef = company._id;
    }

    const isInternship = String(jobType || "").trim().toLowerCase() === "internship";
    const normalizedSalary = isInternship
      ? Number(salary) || 0
      : normalizeSalaryToAnnualINR(salary);

    const placedInfoPayload = {
      companyRef,
      interviewRecordId,
      companyName,
      salary: normalizedSalary,
      location,
      jobProfile,
      jobType,
      joiningDate: joiningDate ? new Date(joiningDate) : null,
      offerLetterURL,
      applicationURL,
    };

    const targetStatus = isInternship ? "Internship" : "Placed";
    const targetReadiness = isInternship ? "Internship" : "Placed";

    const studentToUpdate = await Student.findById(studentId);
    if (!studentToUpdate) return res.status(404).json({ message: "Student not found" });

    const studentUpdateFields = { status: targetStatus };

    if (isInternship) {
      studentUpdateFields.internshipFromLevelId = studentToUpdate.currentLevelId;
      studentUpdateFields.internshipFromSubLevelId = studentToUpdate.currentSubLevelId;
      studentUpdateFields.internshipFromSyllabusVersionId = studentToUpdate.syllabusVersionId;
      studentUpdateFields.internshipFromPlacementReadiness = placement.readinessStatus || "Ready for Placement";
      studentUpdateFields.internshipDetails = {
        companyName: companyName.trim(),
        position: jobProfile.trim(),
        location: location.trim(),
        internshipType: salary && Number(salary) > 0 ? "Paid" : "Unpaid",
        stipend: salary ? String(salary).trim() : "",
        startDate: joiningDate ? new Date(joiningDate) : new Date(),
        markedBy: req.user?._id || req.user?.id || null,
        markedByName: req.user?.name || "",
        markedAt: new Date(),
        fromLevelId: studentToUpdate.currentLevelId,
        fromSubLevelId: studentToUpdate.currentSubLevelId,
        fromSyllabusVersionId: studentToUpdate.syllabusVersionId,
      };
      await recordOngoingInternship(studentToUpdate, studentUpdateFields.internshipDetails, { source: "Placement Drive" });
      studentUpdateFields.internshipHistory = studentToUpdate.internshipHistory;
    } else if (studentToUpdate.status === "Internship" || studentToUpdate.internshipDetails?.companyName) {
      await closeOngoingInternship(studentToUpdate, {
        targetStatus: "Converted to Placed",
        endDate: joiningDate ? new Date(joiningDate) : new Date(),
        revertedBy: req.user?._id || req.user?.id || null,
        revertedByName: req.user?.name || "",
      });
      studentUpdateFields.internshipHistory = studentToUpdate.internshipHistory;
      studentUpdateFields.internshipDetails = null;
      studentUpdateFields.internshipFromLevelId = null;
      studentUpdateFields.internshipFromSubLevelId = null;
      studentUpdateFields.internshipFromSyllabusVersionId = null;
      studentUpdateFields.internshipFromPlacementReadiness = null;
    }

    // Atomic write — placement.placedInfo + Student status together
    // If either fails, both are rolled back (on replica set) or both run (standalone)
    await withTransaction(async (session) => {
      placement.placedInfo = placedInfoPayload;
      placement.readinessStatus = targetReadiness;
      await placement.save({ session });
      await Student.findByIdAndUpdate(
        studentId,
        studentUpdateFields,
        { session }
      );
    });

    try {
      const { createNotification } = require("../../services/notificationService");
      createNotification({
        title: "Placement Confirmed",
        message: `Congratulations! Your placement at ${companyName}${jobProfile ? ` as ${jobProfile}` : ""} has been confirmed.`,
        type: "success",
        category: "placement",
        studentId,
        recipientRole: "student",
        actorId: req.user?.id || req.user?._id || null,
        actorName: req.user?.name || "",
        actorRole: req.user?.role || "",
        metadata: { companyName, jobProfile, salary, location },
      }).catch((err) => console.error("Placement notification error:", err));
    } catch (notifErr) {
      console.error("Failed to trigger placement notification:", notifErr);
    }

    res.json({
      success: true,
      message: selectedInterview
        ? "Student placement confirmed from interview process"
        : "Student placement confirmed directly",
      data: placedInfoPayload,
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 7. GET PLACED STUDENTS
exports.getPlacedStudents = async (req, res) => {
  try {
    const extraFilter = {
      $or: [{ placedInfo: { $ne: null } }, { readinessStatus: "Placed" }]
    };
    if (req.query.subDepartmentId) {
      extraFilter.subDepartmentId = req.query.subDepartmentId;
    }
    const filter = placementFilter(req, extraFilter);

    const placements = await StudentPlacement.find(filter)
      .populate({
        path: "studentId",
        select:
          "firstName lastName prkey course year currentYear gender fatherName motherName village tehsil district address email studentMobile image subDepartmentId currentLevelId status twoFactorEnabled isUIUX technology techno track",
        populate: [
          {
            path: "subDepartmentId",
            select: "name departmentId",
            populate: { path: "departmentId", select: "name code logo" },
          },
          {
            path: "currentLevelId",
            select: "name order",
          },
        ],
      })
      .populate({
        path: "subDepartmentId",
        select: "name departmentId",
        populate: { path: "departmentId", select: "name code logo" },
      })
      .populate("placedInfo.companyRef", "companyName location headOffice companyLogo")
      .lean();

    const studentIdSet = new Set();
    const data = placements
      .filter((p) => p.studentId && p.studentId.status !== "Internship" && p.readinessStatus !== "Internship")
      .map((p) => {
        studentIdSet.add(p.studentId._id.toString());
        const resolvedSubDept =
          (p.subDepartmentId && typeof p.subDepartmentId === "object" && p.subDepartmentId.name
            ? p.subDepartmentId
            : null) ||
          (p.studentId?.subDepartmentId && typeof p.studentId.subDepartmentId === "object"
            ? p.studentId.subDepartmentId
            : null) ||
          p.subDepartmentId ||
          p.studentId?.subDepartmentId;

        return {
          _id: p.studentId?._id,
          firstName: p.studentId?.firstName,
          lastName: p.studentId?.lastName,
          prkey: p.studentId?.prkey,
          course: p.studentId?.course,
          year: p.studentId?.year || p.studentId?.currentYear || "",
          currentYear: p.studentId?.currentYear || p.studentId?.year || "",
          currentLevelName: p.studentId?.currentLevelId?.name || "",
          gender: p.studentId?.gender || "",
          fatherName: p.studentId?.fatherName || "",
          motherName: p.studentId?.motherName || "",
          village: p.studentId?.village || "",
          tehsil: p.studentId?.tehsil || "",
          district: p.studentId?.district || "",
          address: p.studentId?.address || "",
          email: p.studentId?.email,
          studentMobile: p.studentId?.studentMobile,
          image: p.studentId?.image,
          subDepartmentId: resolvedSubDept,
          status: p.studentId?.status || "Placed",
          twoFactorEnabled: Boolean(p.studentId?.twoFactorEnabled),
          isUIUX: Boolean(p.studentId?.isUIUX),
          technology: p.studentId?.technology || p.studentId?.techno || p.studentId?.track || "",
          readinessStatus: p.readinessStatus || "Placed",
          placedInfo: p.placedInfo,
          PlacementinterviewRecord: p.PlacementinterviewRecord,
        };
      });

    // Also include any Student having status: "Placed" in this department who might not have a StudentPlacement yet
    const studentQuery = {
      ...(req.subDeptFilter || {}),
      status: "Placed",
    };
    if (req.query.subDepartmentId) {
      studentQuery.subDepartmentId = req.query.subDepartmentId;
    }
    const standalonePlaced = await Student.find(studentQuery)
      .select(
        "firstName lastName prkey course year currentYear gender fatherName motherName village tehsil district address email studentMobile image subDepartmentId currentLevelId status twoFactorEnabled isUIUX technology techno track"
      )
      .populate({
        path: "subDepartmentId",
        select: "name departmentId",
        populate: { path: "departmentId", select: "name code logo" },
      })
      .populate("currentLevelId", "name order")
      .lean();

    for (const st of standalonePlaced) {
      if (!studentIdSet.has(st._id.toString())) {
        data.push({
          _id: st._id,
          firstName: st.firstName,
          lastName: st.lastName,
          prkey: st.prkey,
          course: st.course,
          year: st.year || st.currentYear || "",
          currentYear: st.currentYear || st.year || "",
          currentLevelName: st.currentLevelId?.name || "",
          gender: st.gender || "",
          fatherName: st.fatherName || "",
          motherName: st.motherName || "",
          village: st.village || "",
          tehsil: st.tehsil || "",
          district: st.district || "",
          address: st.address || "",
          email: st.email,
          studentMobile: st.studentMobile,
          image: st.image,
          subDepartmentId: st.subDepartmentId,
          status: st.status || "Placed",
          isUIUX: Boolean(st.isUIUX),
          technology: st.technology || st.techno || st.track || "",
          readinessStatus: "Placed",
          placedInfo: null,
          PlacementinterviewRecord: [],
        });
      }
    }

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 8. UPDATE JOB TYPE
exports.updateJobType = async (req, res) => {
  try {
    const { studentId, interviewId, newJobType, newJobProfile, internshipEndDate } = req.body;

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interview = placement.PlacementinterviewRecord.id(interviewId);
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    interview.internshipToJobUpdate = {
      isIntern: newJobType === "Internship",
      internshipEndDate: internshipEndDate || "",
      updatedJobProfile: newJobProfile || interview.jobProfile,
    };

    if (placement.placedInfo && placement.placedInfo.interviewRecordId?.toString() === interviewId) {
      placement.placedInfo.jobType = newJobType;
      placement.placedInfo.jobProfile = newJobProfile || placement.placedInfo.jobProfile;
    }

    await placement.save();
    res.json({ success: true, message: "Job type updated successfully", data: interview });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 9. UPDATE PLACEMENT INFO
exports.updatePlacementInfo = async (req, res) => {
  try {
    const { id } = req.params; // studentId
    const allowedFields = ["salary", "location", "jobProfile", "jobType", "joiningDate"];
    const updateData = {};
    allowedFields.forEach((f) => {
      if (req.body[f] !== undefined) {
        updateData[`placedInfo.${f}`] = f === "salary" ? normalizeSalaryToAnnualINR(req.body[f]) : req.body[f];
      }
    });

    const placement = await StudentPlacement.findOneAndUpdate(
      placementFilter(req, { studentId: id }),
      { $set: updateData },
      { new: true, runValidators: true }
    );
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    res.json({ success: true, message: "Placement info updated", data: placement.placedInfo });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 10. CREATE PLACEMENT POST
exports.createPlacementPost = async (req, res) => {
  try {
    const { studentId, position, companyName, location, hrEmail, companyLogo, headOffice, studentImage } = req.body;

    if (!studentId || !position || !companyName || !headOffice) {
      return res.status(400).json({ message: "Missing required fields: studentId, position, companyName, headOffice" });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: "Student not found" });

    let company = await Company.findOne({ companyName });

    if (!company) {
      if (!companyLogo) return res.status(400).json({ message: "Company logo is required for new company" });
      let logoURL = companyLogo;
      if (companyLogo.startsWith("data:image/")) {
        const r = await cloudinary.uploader.upload(companyLogo, { folder: "company-logos", resource_type: "image" });
        logoURL = r.secure_url;
      }
      company = new Company({
        companyName,
        companyLogo: logoURL,
        headOffice,
        location: location || headOffice,
        hrEmail: hrEmail || "not-provided@example.com",
      });
      await company.save();
    } else {
      if (companyLogo?.startsWith("data:image/")) {
        const r = await cloudinary.uploader.upload(companyLogo, { folder: "company-logos", resource_type: "image" });
        company.companyLogo = r.secure_url;
        await company.save();
      }
    }

    let finalStudentImage = studentImage || student.image;
    if (!finalStudentImage) return res.status(400).json({ message: "Student image is required" });
    if (finalStudentImage.startsWith("data:image/")) {
      const r = await cloudinary.uploader.upload(finalStudentImage, { folder: "student-images", resource_type: "image" });
      finalStudentImage = r.secure_url;
    }

    res.status(200).json({
      success: true,
      message: "Placement post data prepared successfully",
      data: {
        student: { id: student._id, name: `${student.firstName} ${student.lastName}`, course: student.course, image: finalStudentImage },
        company: { id: company._id, name: company.companyName, logo: company.companyLogo, headOffice: company.headOffice },
        position,
        createdAt: new Date(),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 11. UPDATE PLACEMENT POST
exports.updatePlacementPost = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { position, companyName, headOffice, companyLogo, studentImage } = req.body;

    if (!position || !companyName || !headOffice) {
      return res.status(400).json({ message: "Missing required fields: position, companyName, headOffice" });
    }

    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ message: "Student not found" });

    const company = await Company.findOne({ companyName });
    if (!company) return res.status(404).json({ message: "Company not found" });

    if (companyLogo?.startsWith("data:image/")) {
      const r = await cloudinary.uploader.upload(companyLogo, { folder: "company-logos", resource_type: "image" });
      company.companyLogo = r.secure_url;
    }
    company.headOffice = headOffice;
    await company.save();

    let finalStudentImage = student.image;
    if (studentImage?.startsWith("data:image/")) {
      const r = await cloudinary.uploader.upload(studentImage, { folder: "student-images", resource_type: "image" });
      finalStudentImage = r.secure_url;
      student.image = finalStudentImage;
      await student.save();
    }

    const placement = await StudentPlacement.findOne({ studentId });
    if (placement?.placedInfo) {
      placement.placedInfo.jobProfile = position;
      if (headOffice) {
        placement.placedInfo.location = headOffice;
      }
      await placement.save();
    }

    res.status(200).json({
      success: true,
      message: "Placement post updated successfully",
      data: {
        student: { id: student._id, name: `${student.firstName} ${student.lastName}`, image: finalStudentImage, course: student.course },
        company: { id: company._id, name: company.companyName, logo: company.companyLogo, headOffice: company.headOffice },
        position,
        updatedAt: new Date(),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 12. CREATE COMPANY (WITH DUPLICATE PREVENTION & VALIDATION)
exports.createCompany = async (req, res) => {
  try {
    const {
      companyName,
      companyLogo,
      website,
      companyEmail,
      companyContact,
      hrEmail,
      hrContact,
      address,
      city,
      state,
      country,
      location,
      industry,
      companyType,
      description,
      contactPersonName,
      designation,
      contactPersonEmail,
      contactPersonPhone,
      status
    } = req.body;

    // 1. Mandatory field validation
    if (!companyName || !companyName.trim()) {
      return res.status(400).json({ success: false, message: "Company Name is required." });
    }

    // 2. Email format validation
    const emailToValidate = companyEmail || contactPersonEmail || hrEmail;
    if (emailToValidate && emailToValidate.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailToValidate.trim())) {
        return res.status(400).json({ success: false, message: "Please enter a valid email address." });
      }
    }

    // 3. Normalized Duplicate Prevention Check
    const trimmedName = companyName.trim();
    const norm = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, "");

    const existingCompany = await Company.findOne({
      $or: [
        { normalizedName: norm },
        { companyName: { $regex: new RegExp("^" + trimmedName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
      ]
    });

    if (existingCompany) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: "A company with this name already exists.",
        existingCompany
      });
    }

    const newCompany = new Company({
      companyName: trimmedName,
      normalizedName: norm,
      companyLogo: companyLogo || "",
      website: website ? website.trim() : "",
      companyEmail: companyEmail ? companyEmail.trim() : (hrEmail ? hrEmail.trim() : ""),
      companyContact: companyContact ? companyContact.trim() : (hrContact ? hrContact.trim() : ""),
      hrEmail: hrEmail ? hrEmail.trim() : (contactPersonEmail ? contactPersonEmail.trim() : (companyEmail ? companyEmail.trim() : "")),
      hrContact: hrContact ? hrContact.trim() : (contactPersonPhone ? contactPersonPhone.trim() : (companyContact ? companyContact.trim() : "")),
      address: address ? address.trim() : "",
      city: city ? city.trim() : "",
      state: state ? state.trim() : "",
      country: country ? country.trim() : "",
      location: location ? location.trim() : ([city, state, country].filter(Boolean).join(", ") || "Not provided"),
      headOffice: address ? address.trim() : "",
      industry: industry ? industry.trim() : "IT Services",
      companyType: companyType || "IT Services",
      description: description ? description.trim() : "",
      contactPersonName: contactPersonName ? contactPersonName.trim() : "",
      designation: designation ? designation.trim() : "",
      contactPersonEmail: contactPersonEmail ? contactPersonEmail.trim() : "",
      contactPersonPhone: contactPersonPhone ? contactPersonPhone.trim() : "",
      status: status || "Active"
    });

    await newCompany.save();

    res.status(201).json({
      success: true,
      message: "Company added successfully.",
      data: newCompany
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: "A company with this name already exists."
      });
    }
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 12b. CHECK COMPANY DUPLICATE
exports.checkCompanyDuplicate = async (req, res) => {
  try {
    const { name } = req.query;
    if (!name || !name.trim()) {
      return res.status(200).json({ success: true, exists: false });
    }

    const trimmedName = name.trim();
    const norm = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, "");

    const existingCompany = await Company.findOne({
      $or: [
        { normalizedName: norm },
        { companyName: { $regex: new RegExp("^" + trimmedName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
      ]
    });

    if (existingCompany) {
      return res.status(200).json({
        success: true,
        exists: true,
        existingCompany
      });
    }

    res.status(200).json({ success: true, exists: false });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 13. GET ALL COMPANIES (WITH SEARCH, INDUSTRY, LOCATION, STATUS FILTERS)
exports.getAllCompanies = async (req, res) => {
  try {
    const { status, search, industry, location } = req.query;
    const filter = {};

    if (status && status !== "All") {
      filter.status = status;
    }

    const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (industry && industry !== "All") {
      filter.industry = { $regex: new RegExp(esc(industry), "i") };
    }

    if (location && location !== "All") {
      filter.location = { $regex: new RegExp(esc(location), "i") };
    }

    if (search && search.trim()) {
      const q = esc(search.trim());
      filter.$or = [
        { companyName: { $regex: q, $options: "i" } },
        { hrEmail: { $regex: q, $options: "i" } },
        { companyEmail: { $regex: q, $options: "i" } },
        { location: { $regex: q, $options: "i" } },
        { city: { $regex: q, $options: "i" } },
        { contactPersonName: { $regex: q, $options: "i" } },
        { industry: { $regex: q, $options: "i" } }
      ];
    }

    const companies = await Company.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: companies });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 13b. GET COMPANY BY ID (WITH PLACEMENT DRIVES & STUDENT STATS)
exports.getCompanyById = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });

    // Fetch placement drives for this company
    const drives = await PlacementDrive.find({
      $or: [
        { companyRef: company._id },
        { companyName: { $regex: new RegExp("^" + company.companyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
      ]
    }).sort({ driveDate: -1 });

    const driveIds = drives.map(d => d._id);

    // Calculate Placement & Student Stats
    const totalDrives = drives.length;

    // Shortlisted students count
    const shortlistedSet = new Set();
    drives.forEach(d => {
      if (Array.isArray(d.shortlistedStudents)) {
        d.shortlistedStudents.forEach(sid => shortlistedSet.add(sid.toString()));
      }
    });

    // Student Placement records for this company
    const studentPlacements = await StudentPlacement.find({
      $or: [
        { companyRef: company._id },
        { "placedInfo.companyName": { $regex: new RegExp("^" + company.companyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
      ]
    }).populate("studentId", "firstName lastName email studentMobile profileImage course stream");

    // Interviews count
    let interviewingCount = 0;
    let selectedCount = 0;
    if (PlacementInterview) {
      const interviews = await PlacementInterview.find({
        $or: [
          { companyRef: company._id },
          { driveId: { $in: driveIds } },
          { companyName: { $regex: new RegExp("^" + company.companyName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
        ]
      });
      interviewingCount = interviews.filter(i => ["Scheduled", "Ongoing", "Rescheduled"].includes(i.status)).length;
      selectedCount = interviews.filter(i => i.status === "Selected").length;
    }

    const placedCount = studentPlacements.filter(p => p.placementStatus === "Placed" || p.placedInfo?.jobProfile).length;
    const totalStudents = Math.max(shortlistedSet.size, studentPlacements.length, placedCount);

    res.status(200).json({
      success: true,
      data: {
        company,
        drives,
        studentPlacements,
        stats: {
          totalDrives,
          totalStudents,
          shortlisted: shortlistedSet.size,
          interviewing: interviewingCount,
          selected: selectedCount,
          placed: placedCount
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 13c. GET COMPANY BY NAME
exports.getCompanyByName = async (req, res) => {
  try {
    const company = await Company.findOne({
      $or: [
        { companyName: req.params.companyName },
        { normalizedName: req.params.companyName.trim().toLowerCase().replace(/[^a-z0-9]/g, "") }
      ]
    });
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });
    res.status(200).json({ success: true, data: company });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 13d. UPDATE COMPANY
exports.updateCompany = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });

    const {
      companyName,
      companyLogo,
      website,
      companyEmail,
      companyContact,
      hrEmail,
      hrContact,
      address,
      city,
      state,
      country,
      location,
      industry,
      companyType,
      description,
      contactPersonName,
      designation,
      contactPersonEmail,
      contactPersonPhone,
      status
    } = req.body;

    if (companyName && companyName.trim()) {
      const trimmedName = companyName.trim();
      const norm = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, "");

      // Check collision with another company
      const collision = await Company.findOne({
        _id: { $ne: req.params.id },
        $or: [
          { normalizedName: norm },
          { companyName: { $regex: new RegExp("^" + trimmedName.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&') + "$", "i") } }
        ]
      });

      if (collision) {
        return res.status(409).json({
          success: false,
          message: "Another company with this name already exists."
        });
      }

      company.companyName = trimmedName;
      company.normalizedName = norm;
    }

    if (companyLogo !== undefined) company.companyLogo = companyLogo;
    if (website !== undefined) company.website = website.trim();
    if (companyEmail !== undefined) company.companyEmail = companyEmail.trim();
    if (companyContact !== undefined) company.companyContact = companyContact.trim();
    if (hrEmail !== undefined) company.hrEmail = hrEmail.trim();
    if (hrContact !== undefined) company.hrContact = hrContact.trim();
    if (address !== undefined) company.address = address.trim();
    if (city !== undefined) company.city = city.trim();
    if (state !== undefined) company.state = state.trim();
    if (country !== undefined) company.country = country.trim();
    if (location !== undefined) company.location = location.trim();
    if (industry !== undefined) company.industry = industry.trim();
    if (companyType !== undefined) company.companyType = companyType;
    if (description !== undefined) company.description = description.trim();
    if (contactPersonName !== undefined) company.contactPersonName = contactPersonName.trim();
    if (designation !== undefined) company.designation = designation.trim();
    if (contactPersonEmail !== undefined) company.contactPersonEmail = contactPersonEmail.trim();
    if (contactPersonPhone !== undefined) company.contactPersonPhone = contactPersonPhone.trim();
    if (status !== undefined) company.status = status;

    await company.save();

    res.status(200).json({
      success: true,
      message: "Company updated successfully.",
      data: company
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 13e. TOGGLE COMPANY ACTIVE/INACTIVE STATUS
exports.toggleCompanyStatus = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id);
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });

    const newStatus = req.body.status || (company.status === "Active" ? "Inactive" : "Active");
    company.status = newStatus;
    await company.save();

    res.status(200).json({
      success: true,
      message: `Company status changed to ${newStatus}.`,
      data: company
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};


// 14. UPLOAD PLACEMENT DOCUMENTS
exports.uploadPlacementDocuments = async (req, res) => {
  try {
    const { studentId, offerLetter, commitmentApplication, uploadedBy } = req.body;

    if (!studentId || !offerLetter || !commitmentApplication || !uploadedBy) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      placement = await StudentPlacement.findOne(placementFilter(req, { _id: studentId }));
    }
    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });
    if (!placement.placedInfo) return res.status(400).json({ message: "Student is not placed yet" });
    if (placement.offerLetter && placement.commitmentApplication) {
      return res.status(400).json({ message: "Documents already uploaded" });
    }

    placement.offerLetter = offerLetter;
    placement.commitmentApplication = commitmentApplication;
    placement.documentsUploadedBy = uploadedBy;
    placement.documentsUploadedAt = new Date();
    await placement.save();

    res.status(200).json({ success: true, message: "Placement documents uploaded successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 15. GET PLACEMENT DOCUMENTS
exports.getPlacementDocuments = async (req, res) => {
  try {
    const { studentId } = req.params;

    const placement = await StudentPlacement.findOne(placementFilter(req, { studentId }))
      .populate("studentId", "firstName lastName")
      .select("studentId offerLetter commitmentApplication documentsUploadedBy documentsUploadedAt");

    if (!placement) return res.status(404).json({ message: "No documents found or access denied" });

    res.status(200).json({ success: true, data: placement });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 16. GET STUDENT INTERVIEW HISTORY
exports.getStudentInterviewHistory = async (req, res) => {
  try {
    const { studentId } = req.params;

    const placement = await StudentPlacement.findOne(placementFilter(req, { studentId }))
      .populate("PlacementinterviewRecord.companyRef")
      .populate("studentId", "firstName lastName email studentMobile prkey course stream image");

    if (!placement) return res.status(404).json({ message: "Student placement not found or access denied" });

    const interviews = placement.PlacementinterviewRecord.map((i) => ({
      _id: i._id,
      jobProfile: i.jobProfile,
      status: i.status,
      statusRemark: i.statusRemark || "",
      scheduleDate: i.scheduleDate,
      conductedDate: i.conductedDate,
      rescheduleDate: i.rescheduleDate,
      rescheduleHistory: i.rescheduleHistory || [],
      rounds: i.rounds || [],
      company: i.companyRef
        ? { _id: i.companyRef._id, companyName: i.companyRef.companyName, location: i.companyRef.location, companyLogo: i.companyRef.companyLogo }
        : null,
    }));

    res.status(200).json({
      success: true,
      data: {
        student: placement.studentId || null,
        studentName: placement.studentId ? `${placement.studentId.firstName} ${placement.studentId.lastName}` : "—",
        readinessStatus: placement.readinessStatus || "In Progress",
        totalInterviews: interviews.length,
        interviews,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 17. GET PLACED STUDENTS BY COMPANY
exports.getPlacedStudentsByCompany = async (req, res) => {
  try {
    const { companyId } = req.params;

    const company = await Company.findById(companyId);
    if (!company) return res.status(404).json({ success: false, message: "Company not found" });

    const filter = placementFilter(req, { "placedInfo.companyRef": companyId });

    const placements = await StudentPlacement.find(filter)
      .populate("studentId", "firstName lastName email studentMobile course stream fatherName motherName")
      .populate("placedInfo.companyRef", "companyName companyLogo location")
      .lean();

    res.status(200).json({
      success: true,
      company: company.companyName,
      totalPlaced: placements.length,
      students: placements,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error", error: error.message });
  }
};

// 18. UPLOAD RESUME BASE64
exports.uploadResumeBase64 = async (req, res) => {
  try {
    const { studentId } = req.body;
    let resumeBase64 = req.body.resumeBase64 || req.body.fileData;
    if (!studentId || !resumeBase64) {
      return res.status(400).json({ message: "studentId and resumeBase64 (or fileData) are required" });
    }

    if (!resumeBase64.startsWith("data:")) {
      resumeBase64 = `data:application/pdf;base64,${resumeBase64}`;
    }

    let placement = await StudentPlacement.findOne(placementFilter(req, { studentId }));
    if (!placement) {
      const student = await Student.findById(studentId);
      if (!student) return res.status(404).json({ message: "Student not found" });
      placement = new StudentPlacement({
        studentId,
        subDepartmentId: student.subDepartmentId,
        readinessStatus: "Ready",
      });
    }

    const {
      isResumeDocument,
      replaceStudentResumeReferences,
    } = require("../../utils/documentHelpers");

    const result = await cloudinary.uploader.upload(resumeBase64, {
      folder: "student-resumes",
      resource_type: "auto",
      public_id: `${studentId}_resume_${Date.now()}`,
    });

    placement.resumeURL = result.secure_url;
    await placement.save();

    // Sync Student.resumeURL and replace any old resume document so stale resumes are removed
    const studentDoc = await Student.findById(studentId);
    if (studentDoc) {
      const hadResumeDoc = (studentDoc.documents || []).some((d) => isResumeDocument(d?.title));
      await replaceStudentResumeReferences({
        student: studentDoc,
        newResumeUrl: result.secure_url,
        cloudinary,
      });
      if (hadResumeDoc) {
        studentDoc.documents.push({
          title: "Resume / CV",
          fileURL: result.secure_url,
          fileType: "pdf",
          remark: "Updated Resume",
          isExtra: true,
          uploadedAt: new Date(),
        });
      }
      await studentDoc.save();
    }

    res.json({ success: true, message: "Resume uploaded successfully", resumeURL: result.secure_url });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
