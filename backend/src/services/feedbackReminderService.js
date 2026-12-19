const mongoose = require("mongoose");
const Student = require("../models/student/Student");
const TeacherFeedback = require("../models/feedback/TeacherFeedback");
const FeedbackReminderLog = require("../models/feedback/FeedbackReminderLog");
const { _slotHelpers } = require("../controllers/feedback/feedbackController");
const {
  createMailTransporter,
  sendFeedbackReminderEmail,
} = require("./emailService");

const DEFAULT_INTERVAL_MS = 60 * 1000;
const INITIAL_DELAY_MS = 5 * 1000;
const PRE_END_REMINDER_MINUTES = 5;
const DAILY_SECOND_REMINDER_MINUTES = 17 * 60; // 5:00 PM IST
const DAILY_SECOND_REMINDER_SLOT_ID = "__DAILY_5PM__";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let isRunning = false;
let schedulerInterval = null;
let initialTimer = null;

/**
 * Checks eligible students (canGiveFeedback: true) and sends:
 * 1) One reminder email per slot starting 5 minutes before lectureEndMinutes.
 * 2) One daily 5:00 PM IST reminder email if the student still has any unsubmitted slot(s) today.
 */
async function processDueSlotFeedbackReminders(deps = {}) {
  const {
    dbConnection = mongoose.connection,
    StudentModel = Student,
    TeacherFeedbackModel = TeacherFeedback,
    FeedbackReminderLogModel = FeedbackReminderLog,
    getTodayDate = _slotHelpers.getTodayDateString,
    getCurrentMinutes = _slotHelpers.getCurrentMinutesIST,
    resolveStudentDept = _slotHelpers.resolveStudentDepartment,
    getDeptMergedSlots = _slotHelpers.getDepartmentMergedSlots,
    createTransporter = createMailTransporter,
    sendReminder = sendFeedbackReminderEmail,
  } = deps;

  if (dbConnection && dbConnection.readyState !== 1) {
    return { skipped: true, reason: "db_not_ready", sentCount: 0 };
  }

  if (isRunning) {
    return { skipped: true, reason: "already_running", sentCount: 0 };
  }

  const transporter = createTransporter();
  if (!transporter) {
    return { skipped: true, reason: "smtp_not_configured", sentCount: 0 };
  }

  isRunning = true;
  try {
    const todayDate = getTodayDate();
    const currentMinutes = getCurrentMinutes();

    const students = await StudentModel.find({
      canGiveFeedback: true,
      status: { $ne: "Dropped" },
      email: { $exists: true, $nin: ["", null] },
    })
      .select("_id firstName lastName fullName email course subDepartmentId")
      .populate({
        path: "subDepartmentId",
        select: "name departmentId",
        populate: {
          path: "departmentId",
          select: "_id name code reportConfig allowedCourses",
        },
      })
      .lean();

    const eligibleStudents = students.filter((s) =>
      EMAIL_REGEX.test(String(s.email || "").trim())
    );

    if (eligibleStudents.length === 0) {
      return { skipped: false, sentCount: 0, checkedStudents: 0 };
    }

    const studentIds = eligibleStudents.map((s) => s._id);

    const [submittedDocs, sentLogDocs] = await Promise.all([
      TeacherFeedbackModel.find({
        feedbackDate: todayDate,
        studentId: { $in: studentIds },
      })
        .select("studentId slotId")
        .lean(),
      FeedbackReminderLogModel.find({
        reminderDate: todayDate,
        studentId: { $in: studentIds },
      })
        .select("studentId slotId")
        .lean(),
    ]);

    const submittedKeys = new Set(
      submittedDocs.map((d) => `${String(d.studentId)}::${String(d.slotId)}`)
    );
    const alreadyRemindedKeys = new Set(
      sentLogDocs.map((d) => `${String(d.studentId)}::${String(d.slotId)}`)
    );

    const deptSlotsCache = new Map();
    const resolveDepartmentSlotState = async (student) => {
      const deptDoc = await resolveStudentDept(student);
      if (!deptDoc || !deptDoc._id) {
        return { deptDoc: null, activeSlots: [], duePreEndSlots: [] };
      }

      const deptKey = String(deptDoc._id);
      if (!deptSlotsCache.has(deptKey)) {
        const merged = await getDeptMergedSlots(deptDoc, {
          activeOnly: true,
          todayDate,
        });
        const activeSlots = Array.isArray(merged?.slots) ? merged.slots : [];
        const duePreEndSlots = activeSlots.filter((slot) => {
          const lectureEnd = Number(slot?.lectureEndMinutes);
          const feedbackEnd = Number(slot?.feedbackEndMinutes ?? 1439);
          if (!Number.isFinite(lectureEnd)) return false;
          const triggerAt = Math.max(0, lectureEnd - PRE_END_REMINDER_MINUTES);
          // Once 5:00 PM arrives, the consolidated 5:00 PM reminder covers pre-5PM pending slots
          if (
            currentMinutes >= DAILY_SECOND_REMINDER_MINUTES &&
            lectureEnd <= DAILY_SECOND_REMINDER_MINUTES
          ) {
            return false;
          }
          return currentMinutes >= triggerAt && currentMinutes <= feedbackEnd;
        });
        deptSlotsCache.set(deptKey, { deptDoc, activeSlots, duePreEndSlots });
      }

      return deptSlotsCache.get(deptKey);
    };

    const reserveAndSendReminder = async ({
      student,
      deptDoc,
      slotId,
      slotTitle,
      email,
      payload,
    }) => {
      const key = `${String(student._id)}::${slotId}`;
      if (alreadyRemindedKeys.has(key)) {
        return "already_sent";
      }

      // Reserve log record atomically before sending to prevent duplicate emails across ticks/restarts
      try {
        await FeedbackReminderLogModel.create({
          studentId: student._id,
          slotId,
          slotTitle,
          departmentId: deptDoc._id,
          reminderDate: todayDate,
          email,
        });
      } catch (err) {
        if (err && err.code === 11000) {
          alreadyRemindedKeys.add(key);
          return "already_sent";
        }
        throw err;
      }

      alreadyRemindedKeys.add(key);

      const mailResult = await sendReminder({ ...payload, transporter });
      if (mailResult && mailResult.sent) {
        return "sent";
      }

      // Roll back reservation so the next tick retries cleanly
      await FeedbackReminderLogModel.deleteOne({
        studentId: student._id,
        slotId,
        reminderDate: todayDate,
      }).catch(() => {});
      alreadyRemindedKeys.delete(key);
      return "failed";
    };

    let sentCount = 0;
    let daily5PmSentCount = 0;
    let skippedSubmitted = 0;
    let skippedAlreadySent = 0;
    let failedCount = 0;

    for (const student of eligibleStudents) {
      const { deptDoc, activeSlots, duePreEndSlots } =
        await resolveDepartmentSlotState(student);
      if (!deptDoc || activeSlots.length === 0) continue;

      const email = String(student.email || "").trim();
      const studentName =
        String(student.fullName || "").trim() ||
        `${student.firstName || ""} ${student.lastName || ""}`.trim() ||
        "Student";

      for (const slot of duePreEndSlots) {
        const slotId = String(slot.id || slot.key || "").trim();
        if (!slotId) continue;

        const key = `${String(student._id)}::${slotId}`;
        if (submittedKeys.has(key)) {
          skippedSubmitted += 1;
          continue;
        }

        const outcome = await reserveAndSendReminder({
          student,
          deptDoc,
          slotId,
          slotTitle: slot.title || slotId,
          email,
          payload: {
            to: email,
            studentName,
            slotTitle: slot.title || slotId,
            lectureTime: slot.time || "",
            feedbackEndLabel: slot.feedbackEndLabel || "11:59 PM",
            departmentName: deptDoc.name || "",
            reminderType: "slot_pre_end",
          },
        });

        if (outcome === "sent") sentCount += 1;
        else if (outcome === "already_sent") skippedAlreadySent += 1;
        else if (outcome === "failed") failedCount += 1;
      }

      // 5:00 PM IST catch-up reminder if student still has any pending slot feedback today
      const maxFeedbackEnd = activeSlots.reduce(
        (max, s) => Math.max(max, Number(s?.feedbackEndMinutes ?? 1439)),
        1439
      );
      if (
        currentMinutes >= DAILY_SECOND_REMINDER_MINUTES &&
        currentMinutes <= maxFeedbackEnd
      ) {
        const pendingSlots = activeSlots.filter((slot) => {
          const slotId = String(slot.id || slot.key || "").trim();
          if (!slotId) return false;
          const lectureEnd = Number(slot?.lectureEndMinutes);
          const feedbackEnd = Number(slot?.feedbackEndMinutes ?? 1439);
          const triggerAt = Number.isFinite(lectureEnd)
            ? Math.max(0, lectureEnd - PRE_END_REMINDER_MINUTES)
            : 0;
          if (currentMinutes < triggerAt || currentMinutes > feedbackEnd) {
            return false;
          }
          return !submittedKeys.has(`${String(student._id)}::${slotId}`);
        });

        if (pendingSlots.length > 0) {
          const outcome = await reserveAndSendReminder({
            student,
            deptDoc,
            slotId: DAILY_SECOND_REMINDER_SLOT_ID,
            slotTitle: "Daily 5:00 PM Pending Reminder",
            email,
            payload: {
              to: email,
              studentName,
              slotTitle: pendingSlots.map((s) => s.title || s.id).join(", "),
              feedbackEndLabel: pendingSlots[0]?.feedbackEndLabel || "11:59 PM",
              departmentName: deptDoc.name || "",
              reminderType: "daily_5pm",
              pendingSlotTitles: pendingSlots.map((s) => s.title || s.id),
            },
          });

          if (outcome === "sent") {
            sentCount += 1;
            daily5PmSentCount += 1;
          } else if (outcome === "already_sent") {
            skippedAlreadySent += 1;
          } else if (outcome === "failed") {
            failedCount += 1;
          }
        }
      }
    }

    if (sentCount > 0 || failedCount > 0) {
      console.log(
        `[FeedbackReminder] Date=${todayDate} sent=${sentCount} daily5PmSent=${daily5PmSentCount} failed=${failedCount} skippedSubmitted=${skippedSubmitted} skippedAlreadySent=${skippedAlreadySent}`
      );
    }

    return {
      skipped: false,
      todayDate,
      currentMinutes,
      checkedStudents: eligibleStudents.length,
      sentCount,
      daily5PmSentCount,
      failedCount,
      skippedSubmitted,
      skippedAlreadySent,
    };
  } catch (err) {
    const isTransientDbErr =
      err?.name === "MongoServerSelectionError" ||
      err?.name === "MongoNetworkError" ||
      /ENOTFOUND|ECONNRESET|ETIMEDOUT|buffering timed out/i.test(err?.message || "");
    if (isTransientDbErr) {
      console.warn("[FeedbackReminder] Skipped tick (temporary DB/DNS connectivity issue):", err.message);
      return { skipped: true, reason: "transient_db_error", sentCount: 0 };
    }
    console.error("[FeedbackReminder] Error processing slot reminders:", err.message || err);
    return { skipped: false, error: err.message || "Reminder job error", sentCount: 0 };
  } finally {
    isRunning = false;
  }
}

function startFeedbackReminderScheduler(intervalMs = DEFAULT_INTERVAL_MS) {
  if (schedulerInterval || initialTimer) return;

  initialTimer = setTimeout(() => {
    initialTimer = null;
    processDueSlotFeedbackReminders().catch((err) => {
      console.error("[FeedbackReminder] Initial run failed:", err.message || err);
    });
  }, INITIAL_DELAY_MS);
  if (typeof initialTimer.unref === "function") {
    initialTimer.unref();
  }

  schedulerInterval = setInterval(() => {
    processDueSlotFeedbackReminders().catch((err) => {
      console.error("[FeedbackReminder] Scheduled run failed:", err.message || err);
    });
  }, intervalMs);
  if (typeof schedulerInterval.unref === "function") {
    schedulerInterval.unref();
  }

  console.log(
    `Feedback reminder scheduler started (interval: ${Math.round(intervalMs / 1000)}s)`
  );
}

function stopFeedbackReminderScheduler() {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
  }
}

module.exports = {
  processDueSlotFeedbackReminders,
  startFeedbackReminderScheduler,
  stopFeedbackReminderScheduler,
};
