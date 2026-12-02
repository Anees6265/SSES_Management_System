const DailySchedule = require("../../models/schedule/DailySchedule");
const User = require("../../models/user/user");
const { logActivity } = require("../../services/activityLoggerService");
const { escapeRegex } = require("../../utils/securityHelpers");

/**
 * Default sample template matching the institute standard schedule
 */
const DEFAULT_SCHEDULE_TEMPLATE = {
  title: "SANT SINGAJI INSTITUTE OF SCIENCE AND MANAGEMENT, SANDALPUR",
  subTitle: "IT Excellence Group",
  slotsConfig: [
    { id: "slot_1", type: "lecture", title: "Slot 1", time: "10:00 AM to 11:20 AM" },
    { id: "break_1", type: "break", title: "Lunch Break", time: "11:20 AM to 12:00 PM" },
    { id: "slot_2", type: "lecture", title: "Slot 2", time: "12:00 PM to 01:30 PM" },
    { id: "break_2", type: "break", title: "Tea break", time: "1:30 PM to 1:50 PM" },
    { id: "slot_3", type: "lecture", title: "Slot 3", time: "01:50 PM to 03:30 PM" },
  ],
  slot1Time: "10:00 AM to 11:20 AM",
  break1Time: "11:20 AM to 12:00 PM",
  break1Label: "Lunch Break",
  slot2Time: "12:00 PM to 01:30 PM",
  break2Time: "1:30 PM to 1:50 PM",
  break2Label: "Tea break",
  slot3Time: "01:50 PM to 03:30 PM",
  rows: [
    {
      sNo: 1,
      className: "ITEG Lab 1",
      groupName: "ITEG 1A (1st-Year)",
      strength: 74,
      slot1: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir )" },
      slot2: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am )" },
      slot3: { subject: "Practice", faculty: "Saheer Sir", rawText: "Practice (Saheer Sir)" },
    },
    {
      sNo: 2,
      className: "F01",
      groupName: "FTP",
      strength: 20,
      slot1: { subject: "DSA", faculty: "Shivalika Ma'am", rawText: "DSA (Shivalika Ma'am)" },
      slot2: { subject: "Doubt Solving", faculty: "Shivalika Ma'am", rawText: "Doubt Solving (Shivalika Ma'am)" },
      slot3: { subject: "Practice", faculty: "Anirudh Sir", rawText: "Practice (Anirudh Sir)" },
    },
    {
      sNo: 3,
      className: "F02",
      groupName: "ITEG 1C - 2B",
      strength: 40,
      slot1: { subject: "Apti. & Reasoning", faculty: "Anees Sir", rawText: "Apti. & Reasoning (Anees Sir)" },
      slot2: { subject: "LinkedIn Check", faculty: "Anees Sir", rawText: "LinkedIn Check (Anees Sir)" },
      slot3: { subject: "Practice", faculty: "Himanshu Sir", rawText: "Practice (Himanshu Sir)" },
    },
    {
      sNo: 4,
      className: "F03",
      groupName: "ITEG 1A (1st-Year)",
      strength: 50,
      slot1: { subject: "Types of Tags", faculty: "Tanushree Ma'am", rawText: "Types of Tags (Tanushree Ma'am)" },
      slot2: { subject: "Tuple", faculty: "Saheer Sir", rawText: "Tuple (Saheer Sir)" },
      slot3: { subject: "Practice", faculty: "Tanushree Ma'am", rawText: "Practice (Tanushree Ma'am)" },
    },
    {
      sNo: 5,
      className: "F04",
      groupName: "ITEG 1B",
      strength: 43,
      slot1: { subject: "Apti. & Reasoning", faculty: "Himanshu Sir", rawText: "Apti. & Reasoning (Himanshu Sir)" },
      slot2: { subject: "LinkedIn Check", faculty: "Himanshu Sir", rawText: "LinkedIn Check (Himanshu Sir)" },
      slot3: { subject: "Practice", faculty: "Yogendra Sir", rawText: "Practice (Yogendra Sir)" },
    },
    {
      sNo: 6,
      className: "F05",
      groupName: "ITEG 2A",
      strength: 50,
      slot1: { subject: "Number System", faculty: "Anirudh Sir", rawText: "Number System (Anirudh Sir )" },
      slot2: { subject: "Task Checking", faculty: "Anirudh Sir", rawText: "Task Checking (Anirudh Sir)" },
      slot3: { subject: "Practice", faculty: "Shivalika Ma'am", rawText: "Practice (Shivalika Ma'am)" },
    },
    {
      sNo: 7,
      className: "English Lab",
      groupName: "UIUX",
      strength: 20,
      slot1: { subject: "Practice", faculty: "Sanjana Ma'am", rawText: "Practice (Sanjana Ma'am)" },
      slot2: { subject: "Practice", faculty: "", rawText: "Practice" },
      slot3: { subject: "Practice", faculty: "", rawText: "Practice" },
    },
  ],
};

/**
 * 1. CREATE A NEW DAILY SCHEDULE
 */
exports.createSchedule = async (req, res) => {
  try {
    const {
      title,
      subTitle,
      scheduleDate,
      formattedDate,
      dayName,
      dayNumber,
      monthYear,
      department,
      slotsConfig,
      slot1Time,
      break1Time,
      break1Label,
      slot2Time,
      break2Time,
      break2Label,
      slot3Time,
      rows,
      status,
      notes,
    } = req.body;

    if (!scheduleDate || !formattedDate || !dayName || !monthYear) {
      return res.status(400).json({
        success: false,
        message: "Required fields missing: scheduleDate, formattedDate, dayName, monthYear",
      });
    }

    const userId = req.user?.id || req.user?._id;

    // Calculate total strength
    const totalStrength = Array.isArray(rows)
      ? rows.reduce((acc, curr) => acc + (Number(curr.strength) || 0), 0)
      : 0;

    const newSchedule = new DailySchedule({
      title: title || DEFAULT_SCHEDULE_TEMPLATE.title,
      subTitle: subTitle || DEFAULT_SCHEDULE_TEMPLATE.subTitle,
      scheduleDate: new Date(scheduleDate),
      formattedDate,
      dayName,
      dayNumber: dayNumber || "",
      monthYear,
      department: department || "ITEG",
      ...(Array.isArray(slotsConfig) && slotsConfig.length > 0 ? { slotsConfig } : {}),
      slot1Time: slot1Time || DEFAULT_SCHEDULE_TEMPLATE.slot1Time,
      break1Time: break1Time || DEFAULT_SCHEDULE_TEMPLATE.break1Time,
      break1Label: break1Label || DEFAULT_SCHEDULE_TEMPLATE.break1Label,
      slot2Time: slot2Time || DEFAULT_SCHEDULE_TEMPLATE.slot2Time,
      break2Time: break2Time || DEFAULT_SCHEDULE_TEMPLATE.break2Time,
      break2Label: break2Label || DEFAULT_SCHEDULE_TEMPLATE.break2Label,
      slot3Time: slot3Time || DEFAULT_SCHEDULE_TEMPLATE.slot3Time,
      rows: Array.isArray(rows) ? rows : [],
      totalStrength,
      status: status || "published",
      notes: notes || "",
      createdBy: userId,
      updatedBy: userId,
    });

    await newSchedule.save();

    // Log user activity if service is available
    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "CREATE",
          module: "Schedule",
          description: `Created schedule for ${formattedDate} (${dayName}) - ${totalStrength} students scheduled.`,
        });
      }
    } catch (_) {}

    return res.status(201).json({
      success: true,
      message: "Daily schedule created successfully",
      data: newSchedule,
    });
  } catch (error) {
    console.error("Error creating daily schedule:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create daily schedule",
    });
  }
};

/**
 * 2. GET ALL SCHEDULES (with search, pagination & date filtering)
 */
exports.getAllSchedules = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = "",
      startDate,
      endDate,
      status,
      department,
    } = req.query;

    const query = {};

    if (status) {
      query.status = status;
    }

    if (department) {
      query.department = department;
    }

    if (startDate || endDate) {
      query.scheduleDate = {};
      if (startDate) {
        const start = new Date(startDate);
        start.setHours(0, 0, 0, 0);
        query.scheduleDate.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.scheduleDate.$lte = end;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      query.$or = [
        { formattedDate: regex },
        { dayName: regex },
        { dayNumber: regex },
        { monthYear: regex },
        { "rows.className": regex },
        { "rows.groupName": regex },
        { "rows.slot1.subject": regex },
        { "rows.slot1.faculty": regex },
        { "rows.slot2.subject": regex },
        { "rows.slot2.faculty": regex },
        { "rows.slot3.subject": regex },
        { "rows.slot3.faculty": regex },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [schedules, total] = await Promise.all([
      DailySchedule.find(query)
        .sort({ scheduleDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("createdBy", "name email role")
        .populate("updatedBy", "name email role")
        .lean(),
      DailySchedule.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      data: schedules,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    console.error("Error fetching daily schedules:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch schedules",
    });
  }
};

/**
 * 3. GET SCHEDULE BY ID
 */
exports.getScheduleById = async (req, res) => {
  try {
    const { id } = req.params;

    const schedule = await DailySchedule.findById(id)
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role");

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: schedule,
    });
  } catch (error) {
    console.error("Error fetching schedule by ID:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch schedule",
    });
  }
};

/**
 * 4. UPDATE SCHEDULE BY ID
 */
exports.updateSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    const userId = req.user?.id || req.user?._id;
    updateData.updatedBy = userId;

    if (Array.isArray(updateData.rows)) {
      updateData.totalStrength = updateData.rows.reduce(
        (acc, curr) => acc + (Number(curr.strength) || 0),
        0
      );
    }

    if (updateData.scheduleDate) {
      updateData.scheduleDate = new Date(updateData.scheduleDate);
    }

    const updated = await DailySchedule.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role");

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "UPDATE",
          module: "Schedule",
          description: `Updated schedule for ${updated.formattedDate} (${updated.dayName}).`,
        });
      }
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: "Schedule updated successfully",
      data: updated,
    });
  } catch (error) {
    console.error("Error updating schedule:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update schedule",
    });
  }
};

/**
 * 5. DELETE SCHEDULE BY ID
 */
exports.deleteSchedule = async (req, res) => {
  try {
    const { id } = req.params;

    const schedule = await DailySchedule.findByIdAndDelete(id);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Schedule not found",
      });
    }

    try {
      if (typeof logActivity === "function") {
        logActivity({
          req,
          user: req.user,
          action: "DELETE",
          module: "Schedule",
          description: `Deleted schedule for ${schedule.formattedDate} (${schedule.dayName}).`,
        });
      }
    } catch (_) {}

    return res.status(200).json({
      success: true,
      message: "Schedule deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting schedule:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete schedule",
    });
  }
};

/**
 * 6. DUPLICATE SCHEDULE (Clone for a new date)
 */
exports.duplicateSchedule = async (req, res) => {
  try {
    const { id } = req.params;
    const { targetDate, formattedDate, dayName, dayNumber, monthYear } = req.body;

    const original = await DailySchedule.findById(id).lean();
    if (!original) {
      return res.status(404).json({
        success: false,
        message: "Source schedule not found",
      });
    }

    const userId = req.user?.id || req.user?._id;
    delete original._id;
    delete original.createdAt;
    delete original.updatedAt;

    const newSchedule = new DailySchedule({
      ...original,
      scheduleDate: targetDate ? new Date(targetDate) : new Date(),
      formattedDate: formattedDate || original.formattedDate,
      dayName: dayName || original.dayName,
      dayNumber: dayNumber || original.dayNumber,
      monthYear: monthYear || original.monthYear,
      status: "draft",
      createdBy: userId,
      updatedBy: userId,
    });

    await newSchedule.save();

    return res.status(201).json({
      success: true,
      message: "Schedule duplicated successfully",
      data: newSchedule,
    });
  } catch (error) {
    console.error("Error duplicating schedule:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to duplicate schedule",
    });
  }
};

/**
 * 7. GET FACULTY LIST (for quick autocomplete and dropdowns)
 */
exports.getFacultyList = async (req, res) => {
  try {
    const staffRoles = [
      "faculty",
      "admin",
      "superadmin",
      "hod",
      "coordinator",
      "cordinator",
      "placement_officer",
    ];

    const users = await User.find({
      isActive: true,
      role: { $in: staffRoles },
    })
      .select("name email role position department")
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: users,
    });
  } catch (error) {
    console.error("Error fetching faculty list:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch faculty list",
    });
  }
};

/**
 * 8. GET DEFAULT TEMPLATE & PRESETS
 */
exports.getDefaultTemplate = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      data: DEFAULT_SCHEDULE_TEMPLATE,
      presets: [
        {
          id: "standard",
          name: "Standard Schedule (10:00 AM - 03:30 PM)",
          slot1Time: "10:00 AM to 11:20 AM",
          break1Time: "11:20 AM to 12:00 PM",
          break1Label: "Lunch Break",
          slot2Time: "12:00 PM to 01:30 PM",
          break2Time: "1:30 PM to 1:50 PM",
          break2Label: "Tea break",
          slot3Time: "01:50 PM to 03:30 PM",
        },
        {
          id: "extended",
          name: "Extended Schedule (10:00 AM - 04:00 PM)",
          slot1Time: "10:00 AM to 11:40 AM",
          break1Time: "11:40 AM to 12:20 PM",
          break1Label: "Lunch Break",
          slot2Time: "12:20 PM to 02:00 PM",
          break2Time: "2:00 PM to 2:15 PM",
          break2Label: "Tea break",
          slot3Time: "02:15 PM to 04:00 PM",
        },
      ],
      commonSubjects: [
        "Tuple",
        "DSA",
        "Apti. & Reasoning",
        "Types of Tags",
        "Number System",
        "Practice",
        "Doubt Solving",
        "Task Checking",
        "LinkedIn Check",
        "Web Development",
        "Python Programming",
        "Java Fullstack",
        "MERN Stack",
        "Database / SQL",
        "Soft Skills & Communication",
      ],
      commonRooms: [
        "ITEG Lab 1",
        "ITEG Lab 2",
        "F01",
        "F02",
        "F03",
        "F04",
        "F05",
        "English Lab",
        "Seminar Hall",
        "Conference Room",
      ],
      commonGroups: [
        "ITEG 1A (1st-Year)",
        "ITEG 1B",
        "ITEG 1C - 2B",
        "ITEG 2A",
        "ITEG 2B",
        "FTP",
        "UIUX",
        "MEG 1A",
        "BEG 1A",
      ],
    });
  } catch (error) {
    console.error("Error getting default template:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to get template",
    });
  }
};
