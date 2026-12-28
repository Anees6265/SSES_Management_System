/* eslint-disable react/prop-types */
import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  useGetNewStudentByIdQuery,
  useUpdateStudentImageMutation,
  useUploadResumeMutation,
  useUpdateStudentEmailMutation,
  useGetReportCardQuery,
  useSetStudentPasswordMutation,
  useGetStudentLevelHistoryQuery,
  useShiftToUIUXMutation,
  useUpdateStudentByIdMutation
} from "../../../redux/api/authApi";
import { taskAPI } from '../../../services/taskService';
import { API_BASE_URL } from '../../../config/apiConfig';
import PermissionModal from "./PermissionModal";
import PlacementModal from "./PlacementModal";
import Loader from "../../shared/loader/Loader";
import UpdateTechnologyModal from "./UpdateTechnologyModal";
import { toast } from "react-toastify";
import { viewResume, downloadResume } from "../../../utils/resumeHelpers";
import { adminResetStudentTwoFactor } from "../../../services/twoFactorApi";
import { getTwoFactorError } from "../../shared/twoFactor/twoFactorErrors";
import TwoFactorResetConfirmModal from "../../shared/twoFactor/TwoFactorResetConfirmModal";

// Icons & Images
import profilePlaceholder from "../../../assets/images/profile-img.png";
import attendence from "../../../assets/icons/attendence-card-icon.png";
import level from "../../../assets/icons/level-card-icon.png";
import permission from "../../../assets/icons/permission-card-icon.png";
import placed from "../../../assets/icons/placement-card-icon.png";
import company from "../../../assets/icons/company-icon.png";
import position from "../../../assets/icons/position-icon.png";
import loca from "../../../assets/icons/location-icon.png";
import date from "../../../assets/icons/calendar-icon.png";
import download from "../../../assets/icons/download-icon.png";
import studentProfileBg from "../../../assets/images/Student_profile_2nd_bg.jpg";
import Header from '../../shared/sidebar/Header';
import { IoCamera } from "react-icons/io5";
import { MdLock, MdCheck, MdEmail, MdTune, MdDesignServices, MdSecurity } from "react-icons/md";
import { FaExchangeAlt } from "react-icons/fa";
import { FiChevronDown } from "react-icons/fi";

const translateLevelName = (name) => {
  if (!name) return "";
  const cleaned = name.trim().toLowerCase();
  if (cleaned.includes("level 1") || cleaned.includes("1a") || cleaned.includes("1b") || cleaned.includes("1c")) return "1st Year";
  if (cleaned.includes("level 2") || cleaned.includes("2a") || cleaned.includes("2b") || cleaned.includes("2c")) return "2nd Year";
  if (cleaned.includes("level 3") || cleaned.includes("3a") || cleaned.includes("3b") || cleaned.includes("3c")) return "3rd Year";
  if (cleaned.includes("level 4") || cleaned.includes("4a") || cleaned.includes("4b") || cleaned.includes("4c")) return "4th Year";

  const numMatch = name.match(/\d+/);
  if (numMatch) {
    const num = numMatch[0];
    if (num === "1") return "1st Year";
    if (num === "2") return "2nd Year";
    if (num === "3") return "3rd Year";
    if (num === "4") return "4th Year";
    return `${num}th Year`;
  }
  return name;
};

const isNaturallyITEG = (c) => {
  const s = String(c || "").trim().toLowerCase();
  return s.includes("bca") || s.includes("diploma");
};

export default function StudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser, role: authRole } = useSelector((state) => state.auth || {});
  const isSuperAdmin =
    String(authRole || authUser?.role || localStorage.getItem("role") || "")
      .toLowerCase()
      .trim() === "superadmin";
  const { data: studentData, isLoading, isError, refetch } = useGetNewStudentByIdQuery(id);
  const { data: levelHistoryResponse } = useGetStudentLevelHistoryQuery(id);

  const daysInSubLevel = useMemo(() => {
    if (!studentData) return null;
    const currentSubLevelId = studentData.currentSubLevelId?._id || studentData.currentSubLevelId;
    if (!currentSubLevelId) return null;

    let entryDate = null;
    const history = levelHistoryResponse?.data;
    if (Array.isArray(history)) {
      const currentProgress = history.find(h =>
        (h.subLevelId?._id || h.subLevelId)?.toString() === currentSubLevelId.toString()
      );
      if (currentProgress) {
        entryDate = currentProgress.startedAt || currentProgress.createdAt;
      }
      if (!entryDate) {
        const completedProgress = [...history]
          .filter(h => h.status === 'completed' && h.completedAt)
          .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));
        if (completedProgress.length > 0) {
          entryDate = completedProgress[0].completedAt;
        }
      }
    }
    if (!entryDate) {
      entryDate = studentData.createdAt;
    }
    if (!entryDate) return null;

    const diffTime = Math.abs(new Date() - new Date(entryDate));
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 0 ? "Today" : diffDays === 1 ? "1 Day" : `${diffDays} Days`;
  }, [studentData, levelHistoryResponse]);
  const { data: reportCardResponse, isLoading: reportLoading } = useGetReportCardQuery(id);
  const reportCardData = reportCardResponse?.data;
  const [updateStudentImage] = useUpdateStudentImageMutation();
  const [uploadResume, { isLoading: isResumeUploading }] = useUploadResumeMutation();
  const [updateStudentEmail, { isLoading: isEmailUpdating }] = useUpdateStudentEmailMutation();
  const [setStudentPassword] = useSetStudentPasswordMutation();

  // New schema adapters — map new fields to what the UI expects
  const currentLevelName = studentData?.currentLevelId?.name || "—";
  const currentSubLevelName = studentData?.currentSubLevelId?.name || "—";
  const latestLevel = currentSubLevelName;
  const currentLevel = currentSubLevelName;

  const [isPermissionModalOpen, setPermissionModalOpen] = useState(false);
  const [isPlacedModalOpen, setPlacedModalOpen] = useState(false);
  const [isYearView, setIsYearView] = useState(false);
  const [isTechModalOpen, setTechModalOpen] = useState(false);
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [isEmailModalOpen, setEmailModalOpen] = useState(false);
  const [isReportCardOpen, setReportCardOpen] = useState(false);
  const [isSetPasswordOpen, setSetPasswordOpen] = useState(false);
  const [isResetting2FA, setIsResetting2FA] = useState(false);
  const [isReset2FAConfirmOpen, setReset2FAConfirmOpen] = useState(false);
  const [isShiftModalOpen, setShiftModalOpen] = useState(false);

  const handleResetStudentTwoFactor = () => {
    if (!isSuperAdmin || isResetting2FA || !studentData?._id) return;
    setActionsOpen(false);
    setReset2FAConfirmOpen(true);
  };

  const confirmResetStudentTwoFactor = async () => {
    if (!isSuperAdmin || isResetting2FA || !studentData?._id) return;
    setIsResetting2FA(true);
    try {
      await adminResetStudentTwoFactor(studentData._id);
      setReset2FAConfirmOpen(false);
      toast.success("Student 2FA has been reset");
      if (refetch) refetch();
    } catch (err) {
      toast.error(getTwoFactorError(err).message);
    } finally {
      setIsResetting2FA(false);
    }
  };
  const [isActionsOpen, setActionsOpen] = useState(false);

  const actionsMenuRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target)) {
        setActionsOpen(false);
      }
    };
    if (isActionsOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isActionsOpen]);

  const [shiftToUIUX, { isLoading: isShiftingToUIUX }] = useShiftToUIUXMutation();
  const [updateStudent, { isLoading: isUpdatingStudent }] = useUpdateStudentByIdMutation();

  const handleToggleMarkUIUX = async () => {
    try {
      const nextStatus = !studentData?.isUIUX;
      await updateStudent({ id, data: { isUIUX: nextStatus } }).unwrap();
      toast.success(nextStatus ? "Marked as UIUX student successfully" : "Removed from UIUX student");
      setActionsOpen(false);
      if (refetch) refetch();
    } catch (err) {
      console.error("Failed to update UI/UX status:", err);
      toast.error(err?.data?.message || err?.message || "Failed to update UIUX status");
    }
  };

  const isAlreadyUIUX = useMemo(() => {
    const subDeptName = String(studentData?.subDepartmentId?.name || "").trim().toLowerCase();
    const tech = String(studentData?.technology || studentData?.techno || studentData?.track || "").trim().toLowerCase();
    return subDeptName.includes("ui/ux") || subDeptName.includes("uiux") || tech === "ui/ux";
  }, [studentData]);

  const handleShiftToUIUX = async () => {
    try {
      const res = await shiftToUIUX(id).unwrap();
      toast.success(res?.message || "Student shifted to ITEG (UI/UX) successfully!");
      setShiftModalOpen(false);
      if (refetch) refetch();
    } catch (err) {
      console.error("Failed to shift student to UI/UX:", err);
      toast.error(err?.data?.message || err?.message || "Failed to shift student to UI/UX");
    }
  };

  const fileInputRef = useRef(null);


  // Helper function to get resume URL from various possible field names
  const getResumeUrl = () => {
    return studentData?.resumeURL ||
      studentData?.resume ||
      studentData?.resumeUrl ||
      studentData?.resume_url ||
      null;
  };

  // Handlers for viewing and downloading resume with student name
  const handleViewResume = () => {
    const resumeUrl = getResumeUrl();
    const studentDisplayName = studentData?.fullName || `${studentData?.firstName || ""} ${studentData?.lastName || ""}`.trim() || "Student";
    viewResume(resumeUrl, studentDisplayName);
  };

  const handleDownloadResume = () => {
    const resumeUrl = getResumeUrl();
    const studentDisplayName = studentData?.fullName || `${studentData?.firstName || ""} ${studentData?.lastName || ""}`.trim() || "Student";
    downloadResume(resumeUrl, studentDisplayName);
  };

  // canChooseElective: new schema doesn't have techno/level[] — disable for now
  const canChooseElective = () => false;

  const handleImageUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size should be less than 5MB');
      return;
    }

    setIsImageUploading(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const base64Image = e.target.result;
        // console.log('Uploading image for student ID:', studentData._id);

        // Update student image via RTK Query
        const result = await updateStudentImage({
          id: studentData._id,
          image: base64Image
        }).unwrap();

        // console.log('Image upload successful:', result);

      } catch (error) {
        // console.error('Error uploading image:', error);
        const errorMessage = error?.data?.message || error?.message || 'Unknown error';
        toast.error(`Failed to upload image: ${errorMessage}`);
      } finally {
        setIsImageUploading(false);
      }
    };

    reader.onerror = () => {
      // console.error('Error reading file');
      toast.error('Error reading file');
      setIsImageUploading(false);
    };

    reader.readAsDataURL(file);
  };

  const triggerImageUpload = () => {
    fileInputRef.current?.click();
  };

  const handleResumeUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    if (file.type !== 'application/pdf') {
      toast.error('Please select a PDF file');
      return;
    }

    // Validate file size (max 5MB to avoid server issues)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Resume size should be less than 5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const base64Data = e.target.result;
        // Remove the data:application/pdf;base64, prefix
        const base64String = base64Data.split(',')[1];

        // console.log('Uploading resume:', {
        //   studentId: studentData._id,
        //   fileName: file.name,
        //   fileSize: file.size,
        //   base64Length: base64String.length
        // });

        const payload = {
          studentId: studentData._id,
          fileName: file.name,
          fileData: base64String
        };

        // console.log('API Payload:', payload);

        const result = await uploadResume(payload).unwrap();
        // console.log('Upload result:', result);

        toast.success('Resume uploaded successfully!');

        // Clear the file input
        event.target.value = '';

      } catch (error) {
        // console.error('Full error object:', error);
        // console.error('Error status:', error?.status);
        // console.error('Error data:', error?.data);

        let errorMessage = 'Failed to upload resume';
        if (error?.status === 500) {
          errorMessage = 'Server error. Please try with a smaller file or contact support.';
        } else if (error?.data?.message) {
          errorMessage = error.data.message;
        } else if (error?.message) {
          errorMessage = error.message;
        }

        toast.error(errorMessage);
      }
    };

    reader.onerror = () => {
      // console.error('Error reading file');
      toast.error('Error reading file');
    };

    reader.readAsDataURL(file);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader />
      </div>
    );
  }

  if (isError || !studentData) return <div className="p-4 text-red-500">Error loading student data.</div>;

  // Calculate dynamic attendance data
  const calculateAttendanceData = () => {
    const attendanceRecord = studentData.attendanceRecord || [];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const monthlyData = [["Month", "Attendance", { role: "style" }]];

    monthNames.forEach((month, index) => {
      const monthRecord = attendanceRecord.find(record => {
        if (!record.date) return false;
        try {
          const recordDate = new Date(record.date);
          return !isNaN(recordDate.getTime()) && recordDate.getMonth() === index;
        } catch {
          return false;
        }
      });

      const attendanceRate = monthRecord ? monthRecord.attendancePercentage || 0 : 0;
      const color = attendanceRate >= 80 ? "#22C55E" : attendanceRate >= 60 ? "#FDA92D" : "#EF4444";

      monthlyData.push([month, attendanceRate, color]);
    });

    return monthlyData;
  };

  const monthlyData = calculateAttendanceData();

  // Calculate overall attendance rate
  const calculateOverallAttendance = () => {
    const attendanceRecord = studentData.attendanceRecord || [];
    if (attendanceRecord.length === 0) return 0;

    const totalAttendance = attendanceRecord.reduce((sum, record) => sum + (record.attendancePercentage || 0), 0);
    return Math.round(totalAttendance / attendanceRecord.length);
  };

  const overallAttendanceRate = calculateOverallAttendance();
  const permissionsList = Array.isArray(studentData?.permissions) && studentData.permissions.length > 0 
    ? studentData.permissions 
    : (studentData?.permissionDetails?.status ? [studentData.permissionDetails] : []);
  const totalLeaves = studentData?.leaveStats?.total ?? permissionsList.length;
  const approvedLeaves = studentData?.leaveStats?.approved ?? permissionsList.filter(p => (p.status || "").toLowerCase() === "approved").length;
  const rejectedLeaves = studentData?.leaveStats?.rejected ?? permissionsList.filter(p => (p.status || "").toLowerCase() === "rejected").length;
  const pendingLeaves = studentData?.leaveStats?.pending ?? permissionsList.filter(p => (p.status || "").toLowerCase() === "pending").length;
  const hasPermission = totalLeaves > 0;
  const permissionStatus = studentData?.permissionDetails?.status || (pendingLeaves > 0 ? "pending" : (totalLeaves > 0 ? "Resolved" : "No Request"));
  const hasPlacement = !!(studentData?.status === "Placed");
  const placementStatus = hasPlacement ? "Placed" : "Not Placed";
  const studentStatus = (studentData?.status || "").toLowerCase();
  const isDummy = studentStatus === "dummy";
  const isDropped = studentStatus === "dropped";
  const isInactive = isDummy || isDropped;

  const studentSubDeptId = studentData?.subDepartmentId?._id || studentData?.subDepartmentId;
  const progressPath = studentSubDeptId ? `/student-detail-table/${studentSubDeptId}` : '/student-detail-table';

  return (
    <>
      <Header
        title="Student Profile"
        showBack={true}
        onBack={() => {
          navigate(-1);
        }}
        breadcrumbs={[
          { label: 'Academics', path: progressPath },
          { label: 'Student Progress', path: progressPath },
          { label: 'Profile' }
        ]}
      />

      <div className="min-h-screen bg-white py-2 sm:py-4">
        {/* Hero Section with Student Info */}
        <div className="bg-white rounded-2xl overflow-hidden mb-8" style={{ boxShadow: '0 0 25px 8px rgba(0, 0, 0, 0.10)' }}>
          <div className="relative">
            <div className="absolute inset-0" style={{
              backgroundImage: `url(${studentProfileBg})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center'
            }}></div>
            <div className="absolute top-2 sm:top-7 right-2 sm:right-8 flex items-center gap-1.5 sm:gap-3 z-20">
              <button
                disabled={isInactive}
                onClick={() => {
                  if (isInactive) {
                    toast.warning(`Task board is disabled for ${isDropped ? "dropped" : "dummy"} students. Reactivate student to access task board.`);
                    return;
                  }
                  navigate("/student/task-board", {
                    state: {
                      student: studentData,
                      level: studentData.currentLevelId,
                      subdepartment: studentData.subDepartmentId,
                    },
                  });
                }}
                className={`px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] shadow-xs ${isInactive
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed opacity-60'
                    : 'bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white cursor-pointer hover:shadow-md'
                  }`}
                title={isInactive ? `Task board is disabled for ${isDropped ? "dropped" : "dummy"} students` : "Manage student tasks and assignments"}
              >
                <span className="hidden sm:inline">Task List</span>
                <span className="sm:hidden">Tasks</span>
              </button>

              <button
                onClick={() => setEmailModalOpen(true)}
                className="hidden md:inline-flex px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white disabled:opacity-50 cursor-pointer"
              >
                <span className="hidden sm:inline">Update Email</span>
                <span className="sm:hidden">Email</span>
              </button>

              <button
                onClick={() => setSetPasswordOpen(true)}
                className="hidden md:inline-flex px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white cursor-pointer"
              >
                <span className="hidden sm:inline">Set Password</span>
                <span className="sm:hidden">Password</span>
              </button>

              {/* Action Dropdown Menu */}
              <div className="relative" ref={actionsMenuRef}>
                <button
                  type="button"
                  onClick={() => setActionsOpen(prev => !prev)}
                  className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-bold tracking-wider uppercase transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white cursor-pointer inline-flex items-center gap-1.5"
                  title="Profile actions"
                >
                  <span>Action</span>
                  <FiChevronDown size={14} className={`transition-transform duration-200 ${isActionsOpen ? "rotate-180" : ""}`} />
                </button>

                {isActionsOpen && (
                  <div className="absolute right-0 top-full mt-2 w-60 sm:w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-3.5 py-1.5 border-b border-gray-100 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Options
                    </div>

                    {/* Shift to UI/UX Option */}
                    {isAlreadyUIUX ? (
                      <div className="px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-purple-700 bg-purple-50/70 border-l-2 border-purple-500 cursor-default">
                        <MdCheck size={16} className="text-purple-600 shrink-0" />
                        <div className="flex flex-col">
                          <span>In UI/UX</span>
                          <span className="text-[10px] font-normal text-purple-600">ITEG &bull; UI/UX Sub-Department</span>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isDummy || isShiftingToUIUX}
                        onClick={() => {
                          setActionsOpen(false);
                          if (isDummy) {
                            toast.warning("Cannot shift a dummy student");
                            return;
                          }
                          setShiftModalOpen(true);
                        }}
                        className={`w-full px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-left transition-colors cursor-pointer ${isDummy
                            ? 'text-gray-400 cursor-not-allowed opacity-60'
                            : 'text-purple-700 hover:bg-purple-50 active:bg-purple-100'
                          }`}
                      >
                        <FaExchangeAlt size={13} className="text-purple-600 shrink-0" />
                        <div className="flex flex-col">
                          <span className="font-bold">Shift to UI/UX</span>
                          <span className="text-[10px] font-normal text-gray-500">Transfer to ITEG Department</span>
                        </div>
                      </button>
                    )}

                    {/* Mark to UI/UX Student Toggle */}
                    <button
                      type="button"
                      disabled={isDummy || isUpdatingStudent}
                      onClick={handleToggleMarkUIUX}
                      className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-left text-purple-700 hover:bg-purple-50 active:bg-purple-100 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <MdDesignServices size={15} className="text-purple-600 shrink-0" />
                      <div className="flex flex-col">
                        <span className="font-bold">{studentData?.isUIUX ? "Remove from UIUX Student" : "Mark to UIUX student"}</span>
                        <span className="text-[10px] font-normal text-gray-500">
                          {studentData?.isUIUX ? "Remove UI/UX student mark" : "Show in UI/UX & home dept (Others tab)"}
                        </span>
                      </div>
                    </button>

                    <div className="my-1 border-t border-gray-100"></div>

                    {/* Update Email */}
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        setEmailModalOpen(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-xs font-semibold text-gray-700 hover:bg-orange-50 hover:text-orange-600 text-left transition-colors cursor-pointer"
                    >
                      <MdEmail size={16} className="text-gray-400 shrink-0" />
                      <span>Update Email</span>
                    </button>

                    {/* Set Password */}
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        setSetPasswordOpen(true);
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-xs font-semibold text-gray-700 hover:bg-orange-50 hover:text-orange-600 text-left transition-colors cursor-pointer"
                    >
                      <MdLock size={16} className="text-gray-400 shrink-0" />
                      <span>Set Password</span>
                    </button>

                    {/* Reset 2FA (SuperAdmin only) */}
                    {isSuperAdmin && (
                      <button
                        type="button"
                        disabled={isResetting2FA}
                        onClick={handleResetStudentTwoFactor}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 text-left transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <MdSecurity size={16} className="text-rose-500 shrink-0" />
                        <span>{isResetting2FA ? "Resetting 2FA..." : "Reset 2FA"}</span>
                      </button>
                    )}

                    {/* Choose Elective */}
                    <button
                      type="button"
                      disabled={!canChooseElective()}
                      onClick={() => {
                        setActionsOpen(false);
                        if (canChooseElective()) {
                          setTechModalOpen(true);
                        }
                      }}
                      className={`w-full px-3.5 py-2 flex items-center gap-2.5 text-xs font-semibold text-left transition-colors ${canChooseElective()
                          ? 'text-gray-700 hover:bg-orange-50 hover:text-orange-600 cursor-pointer'
                          : 'text-gray-400 cursor-not-allowed opacity-60'
                        }`}
                      title={canChooseElective() ? 'Choose your elective technology' : 'Complete Level 2A/2B/2C to unlock electives'}
                    >
                      <MdTune size={16} className="text-gray-400 shrink-0" />
                      <span>Choose Elective</span>
                    </button>
                  </div>
                )}
              </div>
              {/* <button
                onClick={() => document.getElementById('resume-upload').click()}
                disabled={isResumeUploading}
                className="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 shadow-lg bg-[#FDA92D] hover:bg-[#E6941A] hover:shadow-xl hover:scale-105 text-white disabled:opacity-50"
              >
                {isResumeUploading ? 'Uploading...' : 'Upload Resume'}
              </button> */}
              <input
                id="resume-upload"
                type="file"
                accept=".pdf"
                onChange={handleResumeUpload}
                className="hidden"
              />
            </div>
            <div className="relative px-3 sm:px-8 py-4 sm:py-12">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8">
                <div className="relative">
                  <div className="w-20 h-20 sm:w-32 sm:h-32 rounded-full bg-white p-1 sm:p-2 shadow-md">
                    <img
                      src={studentData.image || profilePlaceholder}
                      alt="Profile"
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <div
                    className="absolute -bottom-1 -right-1 sm:-bottom-2 sm:-right-2 w-8 h-8 sm:w-10 sm:h-10 bg-white rounded-full shadow-md flex items-center justify-center cursor-pointer hover:shadow-lg transition-shadow"
                    onClick={triggerImageUpload}
                    style={{ transform: 'translate(-25%, -25%)' }}
                  >
                    {isImageUploading ? (
                      <div className="w-4 h-4 sm:w-3 sm:h-3 border-2 border-gray-600 border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <IoCamera
                        className="w-5 h-5 sm:w-7 sm:h-6 text-gray-700 hover:text-gray-900" />
                    )}
                  </div>
                  {/* Hidden file input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <h2 className="text-lg sm:text-2xl lg:text-3xl font-bold mb-1 text-white">
                    {studentData.fullName || `${studentData.firstName} ${studentData.lastName}`}
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                    {studentData.studentId && (
                      <span className="bg-white/20 text-white font-mono text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full backdrop-blur-xs font-semibold">
                        ID: {studentData.studentId}
                      </span>
                    )}
                    {studentData.registrationNo && (
                      <span className="bg-white/20 text-white font-mono text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full backdrop-blur-xs font-semibold">
                        Reg: {studentData.registrationNo}
                      </span>
                    )}
                    {studentData.enrollmentNo && (
                      <span className="bg-white/20 text-white font-mono text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full backdrop-blur-xs font-semibold">
                        Enr: {studentData.enrollmentNo}
                      </span>
                    )}
                    {studentData.isUIUX && (
                      <span className="bg-purple-500/30 border border-purple-400/50 text-purple-200 text-[11px] sm:text-xs px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1 backdrop-blur-xs">
                        <MdDesignServices size={12} /> UI/UX Student
                      </span>
                    )}
                  </div>
                  <div className="text-gray-300 mb-3 sm:mb-4 text-xs sm:text-sm flex items-center gap-2 flex-wrap">
                    <span>
                      Course:{" "}
                      <strong className="text-white font-semibold">
                        {studentData.withITEG && !studentData.course?.toUpperCase().includes("ITEG") && !isNaturallyITEG(studentData.course)
                          ? `${studentData.course} + ITEG`
                          : studentData.course || "N/A"}
                      </strong>
                      {studentData.withITEG && !isNaturallyITEG(studentData.course) && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/50 text-indigo-200 text-[10px] font-bold uppercase tracking-wider">
                          ITEG Program
                        </span>
                      )}
                    </span>
                    <span>•</span>
                    <span>
                      Dept:{" "}
                      <strong className="text-white font-semibold">
                        {studentData.subDepartmentId?.departmentId?.name || (studentData.withITEG ? "ITEG" : "—")}
                        {studentData.subDepartmentId?.name ? ` (${studentData.subDepartmentId.name})` : ""}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>Session: <strong className="text-white font-semibold">{studentData.sessionId?.name || "N/A"}</strong></span>
                    {studentData.abcId && (
                      <>
                        <span>•</span>
                        <span className="bg-orange-500/20 text-orange-200 border border-orange-400/30 px-2 py-0.5 rounded-full text-[11px] font-bold">
                          ABC ID: {studentData.abcId}
                        </span>
                      </>
                    )}
                    {studentData.batchYear && (
                      <>
                        <span>•</span>
                        <span className="bg-orange-500/20 text-orange-200 border border-orange-400/30 px-2 py-0.5 rounded-full text-[11px] font-bold">
                          Batch: {studentData.batchYear}
                        </span>
                      </>
                    )}
                    <span>•</span>
                    <span>Year: <strong className="text-white font-semibold">{studentData.year || "1st Year"}</strong></span>
                    <span>•</span>
                    <span>Level: <strong className="text-white font-semibold">{currentLevelName} / {currentSubLevelName}</strong></span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2 lg:gap-6">
                    <ContactCard icon={<svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>} label="Email" value={studentData.email} />
                    <ContactCard icon={<svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>} label="Phone" value={studentData.studentMobile || "N/A"} />
                    <ContactCard icon={<svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>} label="Location" value={studentData.address || studentData.village || "N/A"} />
                    <ContactCard icon={<svg className="w-3 h-3 sm:w-4 sm:h-4 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>} label="Technology" value={studentData.technology || studentData.techno || studentData.track || "Technology Not Updated"} />

                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key Performance Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4 lg:gap-6 mb-4 sm:mb-8 pr-2 sm:pr-0">
          <ProfessionalMetricCard
            icon={attendence}
            title="Report"
            value="View"
            bgColor="#F97316"
            description="Student report"
            onClick={() => navigate(`/student/${id}/report`)}
          />
          <ProfessionalMetricCard
            icon={level}
            title="Level History"
            value={latestLevel}
            bgColor="#8E33FF"
            description="Academic progress"
            onClick={() => navigate(`/student/${id}/level-interviews`)}
          />
          <ProfessionalMetricCard
            icon={permission}
            title="Leave Requests"
            value={`${totalLeaves} Applied`}
            bgColor="#00B8D9"
            description={`${approvedLeaves} Approved · ${rejectedLeaves} Rejected`}
            onClick={() => setPermissionModalOpen(true)}
          />
          <ProfessionalMetricCard
            icon={placed}
            title="Placement Status"
            // value={studentData.placementStatus || "Pending"}
            value={placementStatus || "Pending"}
            bgColor="#22C55E"
            description="Career progress"
            onClick={() => setPlacedModalOpen(true)}
          />
        </div>


        {/* Analytics Dashboard */}
        <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:gap-8 mb-6 sm:mb-8 pr-2 sm:pr-0">
          {/* Attendance Analytics */}
          {/* <div className="lg:col-span-2">
            <div className={`transition-all duration-500 ${isYearView ? 'hidden' : 'block'}`}>
              <AnalyticsCard
                title="Attendance Analytics"
                subtitle="Monthly performance tracking with trends"
                icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
                showButton={true}
                buttonText="Yearly"
                onButtonClick={() => setIsYearView(!isYearView)}
              >
                <div className="h-48 sm:h-80">
                  <Chart
                    chartType="ColumnChart"
                    data={monthlyData}
                    options={{
                      backgroundColor: 'transparent',
                      chartArea: { width: '85%', height: '75%' },
                      colors: ['#22C55E', '#FDA92D', '#EF4444'],
                      bar: { groupWidth: '60%' },
                      hAxis: {
                        textStyle: { color: '#6B7280', fontSize: 11 },
                        gridlines: { color: 'transparent' }
                      },
                      vAxis: {
                        textStyle: { color: '#6B7280', fontSize: 11 },
                        gridlines: { color: '#F3F4F6' }
                      },
                      legend: 'none'
                    }}
                    width="100%"
                    height="100%"
                  />
                </div>
              </AnalyticsCard>
            </div>
            <div className={`transition-all duration-500 ${isYearView ? 'block' : 'hidden'}`}>
              <AnalyticsCard
                title="Attendance Analytics"
                subtitle="Yearly performance overview"
                icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>}
                showButton={true}
                buttonText="Monthly"
                onButtonClick={() => setIsYearView(!isYearView)}
              >
                <div className="h-48 sm:h-80 flex items-center justify-center gap-8">
                  <div className="relative w-80 h-80">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 200 200" opacity={0.7}>
                      <circle cx="100" cy="100" r="40" fill="none" stroke="#F8F9FA" strokeWidth="8" />
                      <circle cx="100" cy="100" r="40" fill="none" stroke="#B66816" strokeWidth="8"
                        strokeDasharray={`${92 * 2.51} 251`} strokeLinecap="round" />

                      <circle cx="100" cy="100" r="60" fill="none" stroke="#F8F9FA" strokeWidth="8" />
                      <circle cx="100" cy="100" r="60" fill="none" stroke="#FDA92D" strokeWidth="8"
                        strokeDasharray={`${88 * 3.77} 377`} strokeLinecap="round" />

                      <circle cx="100" cy="100" r="80" fill="none" stroke="#F8F9FA" strokeWidth="8" />
                      <circle cx="100" cy="100" r="80" fill="none" stroke="#ED9A21" strokeWidth="8"
                        strokeDasharray={`${65 * 5.03} 503`} strokeLinecap="round" />
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <div className="text-2xl font-bold text-gray-800">82%</div>
                      <div className="text-xs text-gray-500">Average</div>
                    </div>

                    <div className="absolute inset-0">
                      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 text-xs font-medium text-gray-600">2024</div>
                      <div className="absolute top-12 left-1/2 transform -translate-x-1/2 text-xs font-medium text-gray-600">2023</div>
                      <div className="absolute top-20 left-1/2 transform -translate-x-1/2 text-xs font-medium text-gray-600">2022</div>
                    </div>
                  </div>

                  <div className="bg-white rounded-lg p-4" style={{ boxShadow: '0 0 18px 5px rgba(0, 0, 0, 0.08)' }}>
                    <h4 className="text-sm font-semibold text-gray-800 mb-4">Progress Rate</h4>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">2024</span>
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-gray-200 rounded-full">
                            <div className="h-2 bg-orange-200 rounded-full" style={{ width: '65%' }}></div>
                          </div>
                          <span className="text-xs font-medium text-gray-700">65%</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">2023</span>
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-gray-200 rounded-full">
                            <div className="h-2 bg-orange-300 rounded-full" style={{ width: '88%' }}></div>
                          </div>
                          <span className="text-xs font-medium text-gray-700">88%</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-600">2022</span>
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-gray-200 rounded-full">
                            <div className="h-2 bg-orange-400 rounded-full" style={{ width: '92%' }}></div>
                          </div>
                          <span className="text-xs font-medium text-gray-700">92%</span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">Trend</span>
                        <span className="text-xs font-medium text-red-600">↓ -4.5%</span>
                      </div>
                    </div>
                  </div>
                </div>
              </AnalyticsCard>
            </div>
          </div> */}

          {/* Progress Overview */}
          <div>
            <AnalyticsCard
              title="Progress Overview"
              subtitle="Academic achievements"
              icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>}
            >
              <DynamicProgressOverview
                studentData={studentData}
                reportCardData={reportCardData}
                reportLoading={reportLoading}
              />
            </AnalyticsCard>
          </div>
        </div>

        {/* Detailed Information Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 mb-4 sm:mb-8 pr-2 sm:pr-0">
          {/* Placement Information */}
          <DetailSection
            title="Placement Information"
            subtitle="Current placement status and company details"
            icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-4m-5 0H3m2 0h4M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>}
          >
            <div className="space-y-4">
              <DetailRow icon={company} label="Company" value={studentData.placedInfo?.companyName || "Not placed yet"} />
              <DetailRow icon={position} label="Position" value={studentData.placedInfo?.jobProfile || "Not placed yet"} />
              <DetailRow icon={loca} label="Location" value={studentData.placedInfo?.location || "Not placed yet"} />
              <DetailRow icon={date} label="Joining Date" value={studentData.placedInfo?.joiningDate ? new Date(studentData.placedInfo.joiningDate).toLocaleDateString() : "Not available"} />
            </div>
            {!studentData.placedInfo?.companyName && (
              <div className="mt-6 p-4 bg-yellow-50 rounded-lg" style={{ boxShadow: '0 0 15px 4px rgba(0, 0, 0, 0.06)' }}>
                <p className="text-sm text-yellow-800">No placement information available yet.</p>
              </div>
            )}
          </DetailSection>

          {/* Permission Details */}
          <DetailSection
            title="Permission Management"
            subtitle="Recent requests and approval status"
            icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>}
          >
            <div className="space-y-4">
              <DetailRow
                icon={permission}
                label="Total Applied"
                value={`${totalLeaves} Requests`}
              />
              <div className="grid grid-cols-2 gap-2 text-center text-xs py-1">
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-100">
                  <span className="text-[10px] text-emerald-600 block font-bold uppercase">Approved</span>
                  <span className="font-extrabold text-emerald-700 text-sm">{approvedLeaves}</span>
                </div>
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-100">
                  <span className="text-[10px] text-rose-600 block font-bold uppercase">Rejected</span>
                  <span className="font-extrabold text-rose-700 text-sm">{rejectedLeaves}</span>
                </div>
              </div>
              <DetailRow
                icon={date}
                label="Last Request"
                value={studentData?.permissionDetails?.uploadDate || permissionsList[0]?.uploadDate
                  ? (() => {
                    try {
                      const date = new Date(studentData?.permissionDetails?.uploadDate || permissionsList[0]?.uploadDate);
                      return !isNaN(date.getTime()) ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Invalid date';
                    } catch {
                      return 'Invalid date';
                    }
                  })()
                  : "No recent requests"}
              />
              <DetailRow
                icon={permission}
                label="Latest Reason"
                value={studentData?.permissionDetails?.remark || permissionsList[0]?.reason || "No reason specified"}
              />
              <DetailRow
                icon={permission}
                label="Approved By"
                value={studentData?.permissionDetails?.approved_by || "No one approved"}
              />
              {studentData?.permissionDetails?.imageURL && (
                <div className="mt-4">
                  <p className="text-xs text-black uppercase tracking-wide font-medium mb-2">Signature</p>
                  <img
                    src={studentData.permissionDetails.imageURL}
                    alt="Permission Signature"
                    className="h-20 object-contain border rounded shadow"
                  />
                </div>
              )}
              <div className="mt-6 p-4 bg-gray-50 rounded-lg" style={{ boxShadow: '0 0 15px 4px rgba(0, 0, 0, 0.06)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Current Status</span>
                  <StatusBadge status={studentData?.permissionDetails?.status || (hasPermission ? "pending" : "No Request")} />
                </div>
              </div>
            </div>
          </DetailSection>
        </div>

        {/* Resume and Additional Info Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 lg:gap-8 mb-4 sm:mb-8 pr-2 sm:pr-0">
          {/* Resume Card */}
          <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: '0 0 22px 6px rgba(0, 0, 0, 0.09)' }}>
            <div className="px-3 sm:px-6 py-3 sm:py-4 border-b-2 border-gray-200 shadow-sm bg-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center bg-gray-100">
                    <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-lg font-bold text-gray-900">Resume</h3>
                    <p className="text-xs sm:text-sm text-gray-600 hidden sm:block">Student's uploaded resume document</p>
                  </div>
                </div>
                <button
                  onClick={() => document.getElementById('resume-upload-profile').click()}
                  disabled={isResumeUploading}
                  className="px-3 sm:px-4 py-1.5 sm:py-2 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-xs sm:text-sm font-bold tracking-wider uppercase rounded-xl transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md disabled:opacity-50 cursor-pointer"
                >
                  <span className="hidden sm:inline">{isResumeUploading ? 'Uploading...' : 'Upload Resume'}</span>
                  <span className="sm:hidden">{isResumeUploading ? 'Upload...' : 'Upload'}</span>
                </button>
              </div>
            </div>
            <div className="p-3 sm:p-6">
              <div className="space-y-4">
                {getResumeUrl() ? (
                  <div>
                    {/* Resume Header */}
                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-t-lg border border-blue-200 border-b-0">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                          <span className="text-blue-600 text-sm">📄</span>
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-blue-900 truncate max-w-[200px] sm:max-w-xs">
                            {(() => {
                              try {
                                const url = getResumeUrl();
                                if (!url) return 'Resume.pdf';
                                const studentDisplayName = studentData?.fullName || `${studentData?.firstName || ""} ${studentData?.lastName || ""}`.trim();
                                return studentDisplayName ? `${studentDisplayName.replace(/\s+/g, '_')}_Resume.pdf` : 'Resume.pdf';
                              } catch {
                                return 'Resume.pdf';
                              }
                            })()}
                          </p>
                          <p className="text-xs text-blue-600">Resume document</p>
                        </div>
                      </div>
                    </div>
                    {/* Resume Card */}
                    <div className="border border-blue-200 rounded-b-lg bg-blue-50 p-6">
                      <div className="text-center">
                        <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                          <span className="text-blue-600 text-2xl">📄</span>
                        </div>
                        <h4 className="text-lg font-semibold text-blue-900 mb-2">Resume Available</h4>
                        <p className="text-sm text-blue-700 mb-4">Student&rsquo;s resume has been uploaded successfully</p>
                        <div className="flex gap-3 justify-center">
                          <button
                            type="button"
                            onClick={handleViewResume}
                            className="px-3 sm:px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer shadow-xs"
                          >
                            <span className="hidden sm:inline">View Resume</span>
                            <span className="sm:hidden">View</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadResume}
                            className="px-3 sm:px-4 py-1.5 sm:py-2 bg-gray-700 hover:bg-gray-800 active:bg-gray-900 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <img src={download} className="w-3.5 h-3.5 sm:w-4 sm:h-4 brightness-0 invert" alt="Download" />
                            <span className="hidden sm:inline">Download</span>
                            <span className="sm:hidden">DL</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-center">
                    <div className="w-12 h-12 bg-gray-200 rounded-lg flex items-center justify-center mx-auto mb-3">
                      <span className="text-gray-400 text-xl">📄</span>
                    </div>
                    <p className="text-sm font-medium text-gray-600 mb-1">No Resume Uploaded</p>
                    <p className="text-xs text-gray-500">Student has not uploaded a resume yet</p>
                  </div>
                )}
              </div>
              <input
                id="resume-upload-profile"
                type="file"
                accept=".pdf"
                onChange={handleResumeUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* Additional Information Card */}
          <DetailSection
            title="Additional Information"
            subtitle="Extra details and notes"
            icon={<svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>}
          >
            <div className="space-y-4">
              {/* Offer Letter */}
              {studentData.placedInfo?.offerLetterURL ? (
                <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                      <span className="text-green-600 text-sm">📄</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-green-900">Offer Letter</p>
                      <p className="text-xs text-green-600">Placement document</p>
                    </div>
                  </div>
                  <a
                    href={studentData.placedInfo.offerLetterURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 bg-green-600 hover:bg-green-700 text-white text-xs font-medium rounded transition-colors flex items-center"
                  >
                    <img src={download} alt="Download" className="w-3 h-3" />
                  </a>
                </div>
              ) : null}

              {/* Application */}
              {studentData.placedInfo?.applicationURL ? (
                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <span className="text-blue-600 text-sm">📋</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-blue-900">Application</p>
                      <p className="text-xs text-blue-600">Placement document</p>
                    </div>
                  </div>
                  <a
                    href={studentData.placedInfo.applicationURL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded transition-colors flex items-center"
                  >
                    <img src={download} alt="Download" className="w-3 h-3" />
                  </a>
                </div>
              ) : null}

              {/* Show message if no documents */}
              {!studentData.placedInfo?.offerLetterURL && !studentData.placedInfo?.applicationURL && (
                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 text-center">
                  <div className="w-12 h-12 bg-gray-200 rounded-lg flex items-center justify-center mx-auto mb-3">
                    <span className="text-gray-400 text-xl">📝</span>
                  </div>
                  <p className="text-sm font-medium text-gray-600 mb-1">No Additional Documents</p>
                  <p className="text-xs text-gray-500">Placement documents will appear here</p>
                </div>
              )}
            </div>
          </DetailSection>
        </div>

      </div>

      {/* Modals */}
      <PermissionModal
        isOpen={isPermissionModalOpen}
        onClose={() => setPermissionModalOpen(false)}
        studentData={studentData}
        studentId={studentData._id}
      />
      <PlacementModal
        isOpen={isPlacedModalOpen}
        onClose={() => setPlacedModalOpen(false)}
        studentData={studentData}
        studentId={studentData._id}
      />
      <UpdateTechnologyModal
        isOpen={isTechModalOpen}
        onClose={() => setTechModalOpen(false)}
        studentId={studentData._id}
        student={studentData}
      />
      <UpdateEmailModal
        isOpen={isEmailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        studentData={studentData}
        onUpdate={updateStudentEmail}
        isLoading={isEmailUpdating}
      />
      <SetPasswordModal
        isOpen={isSetPasswordOpen}
        onClose={() => setSetPasswordOpen(false)}
        studentId={studentData._id}
        onSetPassword={setStudentPassword}
      />
      <ShiftToUIUXModal
        isOpen={isShiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        studentData={studentData}
        onConfirm={handleShiftToUIUX}
        isLoading={isShiftingToUIUX}
      />
      <ReportCardModal
        isOpen={isReportCardOpen}
        onClose={() => setReportCardOpen(false)}
        studentData={studentData}
        currentLevel={currentLevel}
        daysInSubLevel={daysInSubLevel}
      />
      {isSuperAdmin && (
        <TwoFactorResetConfirmModal
          isOpen={isReset2FAConfirmOpen}
          title="Reset Student 2FA"
          message={`Turn off two-factor authentication for ${studentData.firstName || ""} ${studentData.lastName || ""}? Their registered passkeys will be revoked and they must set up 2FA again on their next login.`}
          confirmText="Reset 2FA"
          loading={isResetting2FA}
          onConfirm={confirmResetStudentTwoFactor}
          onCancel={() => !isResetting2FA && setReset2FAConfirmOpen(false)}
        />
      )}
    </>
  );
}

// Professional Contact Card for Hero Section
const ContactCard = ({ icon, label, value }) => (
  <div className="bg-white/20 backdrop-blur-md rounded-lg p-1.5 sm:p-3 border border-white/30" style={{ backdropFilter: 'blur(12px)', background: 'rgba(255, 255, 255, 0.15)' }}>
    <div className="flex items-center gap-1.5 sm:gap-3">
      <div className="w-6 h-6 sm:w-8 sm:h-8 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
        <span className="text-xs sm:text-sm">{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-300 uppercase tracking-wide font-medium">{label}</p>
        <p className="text-xs sm:text-sm font-semibold text-white truncate">{value}</p>
      </div>
    </div>
  </div>
);

// Professional Metric Card with Advanced Styling
const ProfessionalMetricCard = ({ icon, title, value, bgColor, description, onClick }) => (
  <div
    className="group relative bg-white rounded-xl overflow-hidden cursor-pointer"
    style={{ boxShadow: '0 0 20px 5px rgba(0, 0, 0, 0.08)' }}
    onClick={onClick}
  // style={{ backgroundColor: bg }}
  >

    <div className="relative p-2 sm:p-6">
      <div className="flex items-center justify-between mb-2 sm:mb-4">
        <div className="flex-1">
          <p className="text-xs sm:text-sm font-medium text-black mb-0.5 sm:mb-1">{title}</p>
          <h3 className="text-sm sm:text-xl lg:text-2xl font-bold mb-0.5 sm:mb-1" style={{ color: bgColor }}>{value}</h3>
          <p className="text-xs text-black hidden sm:block">{description}</p>
        </div>
        <div className="w-8 h-8 sm:w-12 sm:h-12 rounded-lg sm:rounded-xl flex items-center justify-center shadow-sm"
          style={{ backgroundColor: `${bgColor}90` }}>
          <img src={icon} className="h-3 w-3 sm:h-6 sm:w-6" alt={title} />
        </div>
      </div>
    </div>
  </div>
);

// Analytics Card Container
const AnalyticsCard = ({ title, subtitle, icon, children, showButton, buttonText, onButtonClick }) => (
  <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: '0 0 22px 6px rgba(0, 0, 0, 0.09)' }}>
    <div className="px-3 sm:px-6 py-3 sm:py-4 border-b-2 border-gray-200 shadow-sm bg-white">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center bg-gray-100">
            <span className="text-sm sm:text-lg">{icon}</span>
          </div>
          <div>
            <h3 className="text-sm sm:text-lg font-bold text-gray-900">{title}</h3>
            <p className="text-xs sm:text-sm text-gray-600 hidden sm:block">{subtitle}</p>
          </div>
        </div>
        {showButton && (
          <button
            onClick={onButtonClick}
            className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 hover:text-gray-900 text-xs sm:text-sm font-medium rounded-lg transition-colors duration-200"
          >
            {buttonText}
          </button>
        )}
      </div>
    </div>
    <div className="p-3 sm:p-6">{children}</div>
  </div>
);

// Progress Metric with Bar
const ProgressMetric = ({ title, value, total, color, suffix = '' }) => {
  const percentage = total > 0 ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-black">{title}</span>
        <span className="text-sm font-bold text-black">{value}{suffix}/{total}{suffix}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div
          className="h-2 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${percentage}%`, backgroundColor: color }}
        ></div>
      </div>
    </div>
  );
};

// Dynamic Progress Overview Component
const DynamicProgressOverview = ({ studentData, reportCardData, reportLoading }) => {
  const [taskStats, setTaskStats] = useState(null);
  const [taskLoading, setTaskLoading] = useState(true);

  useEffect(() => {
    const fetchTasks = async () => {
      if (!studentData?._id) { setTaskLoading(false); return; }
      try {
        const token = (() => {
          try {
            const enc = localStorage.getItem('token');
            if (!enc) return null;
            return CryptoJS.AES.decrypt(enc, 'ITEG@123').toString(CryptoJS.enc.Utf8) || null;
          } catch { return null; }
        })();
        const res = await fetch(
          `${API_BASE_URL}/students/${studentData._id}/tasks`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const data = await res.json();
        setTaskStats(data);
      } catch { /* silent */ } finally {
        setTaskLoading(false);
      }
    };
    fetchTasks();
  }, [studentData?._id]);

  if (reportLoading || taskLoading) {
    return <div className="h-48 sm:h-80 flex items-center justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" /></div>;
  }

  const total = taskStats?.totalTasks || 0;
  const completed = taskStats?.completedTasks || 0;
  const pending = taskStats?.pendingTasks || 0;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="h-48 sm:h-80 flex flex-col justify-center space-y-6">
      <ProgressMetric title="Task Completion" value={completionRate} total="100" color="#F97316" suffix="%" />
      <ProgressMetric title="Tasks Completed" value={completed} total={total || 1} color="#22C55E" />
      <ProgressMetric title="Tasks Pending" value={pending} total={total || 1} color="#EF4444" />
      {total > 0 && (
        <div className="text-xs text-gray-500 text-center">{completed}/{total} tasks completed</div>
      )}
    </div>
  );
};

// Detail Section Container
const DetailSection = ({ title, subtitle, icon, children }) => (
  <div className="bg-white rounded-xl overflow-hidden" style={{ boxShadow: '0 0 22px 6px rgba(0, 0, 0, 0.09)' }}>
    <div className="px-3 sm:px-6 py-3 sm:py-4 border-b-2 border-gray-200 shadow-sm bg-white">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center bg-gray-100">
          <span className="text-sm sm:text-lg">{icon}</span>
        </div>
        <div>
          <h3 className="text-sm sm:text-lg font-bold text-gray-900">{title}</h3>
          <p className="text-xs sm:text-sm text-gray-600 hidden sm:block">{subtitle}</p>
        </div>
      </div>
    </div>
    <div className="p-3 sm:p-6">{children}</div>
  </div>
);

// Detail Row Component
const DetailRow = ({ icon, label, value }) => (
  <div className="flex items-center gap-2 sm:gap-4 p-1.5 sm:p-3 rounded-lg hover:bg-gray-50 transition-colors">
    <div className="w-6 h-6 sm:w-10 sm:h-10 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
      <img className="h-3 w-3 sm:h-5 sm:w-5" src={icon} alt={label} />
    </div>
    <div className="flex-1 min-w-0">
      <p className="text-xs text-black uppercase tracking-wide font-medium">{label}</p>
      <p className="text-xs sm:text-sm font-semibold text-black truncate">{value || "N/A"}</p>
    </div>
  </div>
);

// Status Badge Component
const StatusBadge = ({ status }) => {
  const getStatusStyle = (status) => {
    switch (status?.toLowerCase()) {
      case 'approved': return 'bg-green-100 text-green-800 border-green-200';
      case 'pending': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'rejected': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getStatusStyle(status)}`}>
      {status || 'No Status'}
    </span>
  );
};

// Report Card Modal Component
const ReportCardModal = ({ isOpen, onClose, studentData, currentLevel, daysInSubLevel }) => {
  if (!isOpen) return null;

  const currentLevelName = currentLevel?.name || studentData?.currentLevelId?.name || '';

  const calculateGrade = (percentage) => {
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C';
    return 'F';
  };

  const getGradeColor = (grade) => {
    switch (grade) {
      case 'A+': return 'text-green-600';
      case 'A': return 'text-green-500';
      case 'B+': return 'text-blue-600';
      case 'B': return 'text-blue-500';
      case 'C': return 'text-yellow-600';
      default: return 'text-red-600';
    }
  };

  const passedLevels = [];
  const overallAttendance = 0;
  const attendanceGrade = 'N/A';
  const academicGrade = studentData?.status === 'Placed' ? 'A' : 'B';
  const cgpa = '3.0';
  const enrollmentDate = studentData?.createdAt ? new Date(studentData.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A';
  const currentSemester = 1;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-green-600 to-green-800 text-white p-6 rounded-t-xl">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold mb-2">Student Report Card</h2>
              <p className="text-green-100">Academic Performance Summary</p>
            </div>
            <button
              onClick={onClose}
              className="text-white hover:text-gray-200 text-2xl font-bold"
            >
              ×
            </button>
          </div>
        </div>

        {/* Student Info */}
        <div className="p-6 border-b">
          <div className="flex items-center gap-6">
            <img
              src={studentData.image || profilePlaceholder}
              alt="Student"
              className="w-24 h-24 rounded-full object-cover border-4 border-green-200"
            />
            <div className="flex-1">
              <h3 className="text-2xl font-bold text-gray-800">
                {studentData.firstName} {studentData.lastName}
              </h3>
              <div className="grid grid-cols-3 gap-4 mt-3 text-sm">
                <div><span className="font-medium text-gray-600">Registration No:</span> <br /><span className="font-semibold">{studentData.registrationNo || 'N/A'}</span></div>
                <div>
                  <span className="font-medium text-gray-600">Course:</span> <br />
                  <span className="font-semibold inline-flex items-center gap-1.5 flex-wrap">
                    {studentData.withITEG && !studentData.course?.toUpperCase().includes("ITEG") && !isNaturallyITEG(studentData.course)
                      ? `${studentData.course} + ITEG`
                      : studentData.course || 'N/A'}
                    {studentData.withITEG && !isNaturallyITEG(studentData.course) && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
                        ITEG
                      </span>
                    )}
                  </span>
                </div>
                <div><span className="font-medium text-gray-600">Session / Batch:</span> <br /><span className="font-semibold">{studentData.sessionId?.name || 'N/A'}{studentData.batchYear ? ` (${studentData.batchYear})` : ''}</span></div>
                <div><span className="font-medium text-gray-600">Current Semester:</span> <br /><span className="font-semibold">{currentSemester}</span></div>
                <div><span className="font-medium text-gray-600">Email:</span> <br /><span className="font-semibold">{studentData.email}</span></div>
                <div><span className="font-medium text-gray-600">Phone:</span> <br /><span className="font-semibold">{studentData.studentMobile || 'N/A'}</span></div>
                <div><span className="font-medium text-gray-600">Enrollment Date:</span> <br /><span className="font-semibold">{enrollmentDate}</span></div>
                <div><span className="font-medium text-gray-600">Specialization:</span> <br /><span className="font-semibold">{studentData.techno || 'Not Selected'}</span></div>
                <div><span className="font-medium text-gray-600">Address:</span> <br /><span className="font-semibold">{studentData.address || studentData.village || 'N/A'}</span></div>
                <div><span className="font-medium text-gray-600">CGPA:</span> <br /><span className="font-semibold text-green-600 text-lg">{cgpa}/4.0</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* Academic Performance */}
        <div className="p-6">
          <h4 className="text-lg font-bold text-gray-800 mb-4">Academic Performance</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

            {/* Level Progress */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h5 className="font-semibold text-gray-700 mb-3">📚 Course Progress</h5>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {studentData?.academicHistory?.length > 0 ? (
                  studentData.academicHistory.map((h, i) => (
                    <div key={i} className="flex justify-between items-center p-2 bg-white rounded border">
                      <span className="font-medium">{h.yearName}</span>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${h.result === 'Pass' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>{h.result} — {h.percentage}%</span>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500 text-sm">No academic history available</p>
                )}
              </div>
              <div className="mt-3 pt-3 border-t">
                <div className="text-sm text-gray-600">Current: {studentData?.year || translateLevelName(currentLevelName)} ({studentData?.currentLevelId?.name || '—'} / {studentData?.currentSubLevelId?.name || '—'}){daysInSubLevel ? ` (${daysInSubLevel})` : ''}</div>
              </div>
            </div>

            {/* Attendance Summary */}
            {/* <div className="bg-gray-50 rounded-lg p-4">
              <h5 className="font-semibold text-gray-700 mb-3">📅 Attendance Record</h5>
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">N/A</div>
                <div className="text-lg font-semibold text-gray-500">Attendance data not available</div>
                <p className="text-xs text-gray-400 mt-2">Attendance module coming soon</p>
              </div>
            </div> */}

            {/* Skills & Certifications */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h5 className="font-semibold text-gray-700 mb-3">🏆 Skills & Achievements</h5>
              <div className="space-y-3">
                <div className="bg-white p-3 rounded border">
                  <div className="text-sm font-medium text-gray-700">Technical Skills</div>
                  <div className="text-xs text-orange-500 mt-1">{studentData.techno || 'Not Selected'}</div>
                </div>
                <div className="bg-white p-3 rounded border">
                  <div className="text-sm font-medium text-gray-700">Certifications</div>
                  <div className="text-xs text-green-600 mt-1">{passedLevels.length} Level Certificates</div>
                </div>
                <div className="bg-white p-3 rounded border">
                  <div className="text-sm font-medium text-gray-700">Resume Status</div>
                  <div className={`text-xs mt-1 ${studentData?.resumeURL ? 'text-green-600' : 'text-red-600'}`}>
                    {studentData?.resumeURL ? '✓ Uploaded' : '✗ Not Uploaded'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Overall Performance Dashboard */}
          <div className="mt-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-6">
            <h5 className="font-semibold text-gray-700 mb-4">📊 Performance Dashboard</h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-sm text-gray-600 mb-1">CGPA</div>
                <div className="text-2xl font-bold text-green-600">{cgpa}</div>
                <div className="text-xs text-gray-500">Out of 4.0</div>
              </div>
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-sm text-gray-600 mb-1">Academic</div>
                <div className="text-2xl font-bold text-blue-600">{studentData?.currentLevelId?.name || '—'}</div>
                <div className="text-xs text-gray-500">{studentData?.currentSubLevelId?.name || '—'} {daysInSubLevel ? `• ${daysInSubLevel}` : ''}</div>
              </div>
              {/* <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-sm text-gray-600 mb-1">Attendance</div>
                <div className="text-2xl font-bold text-gray-400">N/A</div>
                <div className="text-xs text-gray-500">Coming soon</div>
              </div> */}
              <div className="text-center p-4 bg-white rounded-lg shadow-sm">
                <div className="text-sm text-gray-600 mb-1">Status</div>
                <div className={`text-lg font-bold ${studentData.placedInfo?.companyName ? 'text-green-600' : 'text-yellow-600'
                  }`}>
                  {studentData.placedInfo?.companyName ? 'Placed' : 'Active'}
                </div>
                <div className="text-xs text-gray-500">
                  {studentData.placedInfo?.companyName || 'In Progress'}
                </div>
              </div>
            </div>
          </div>

          {/* Personal & Contact Information (All 26 Fields) */}
          <div className="mt-6 bg-gray-50 rounded-lg p-6">
            <h5 className="font-semibold text-gray-700 mb-4">👤 Personal Information</h5>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div><span className="font-medium text-gray-600">Father's Name:</span> <br />{studentData.fatherName || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Mother's Name:</span> <br />{studentData.motherName || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Father Contact:</span> <br />{studentData.fatherContactNumber || studentData.parentMobile || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Date of Birth:</span> <br />{studentData.dobString || (studentData.dateOfBirth ? new Date(studentData.dateOfBirth).toLocaleDateString('en-GB') : (studentData.dob ? new Date(studentData.dob).toLocaleDateString('en-GB') : 'N/A'))}</div>
              <div><span className="font-medium text-gray-600">Gender:</span> <br />{studentData.gender || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Category:</span> <br />{studentData.category || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Aadhar No:</span> <br />{studentData.aadharNo || studentData.aadharCard || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Blood Group:</span> <br />{studentData.bloodGroup || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Emergency Contact:</span> <br />{studentData.emergencyContact || studentData.parentMobile || 'N/A'}</div>
            </div>

            {/* Address & Group Details */}
            <div className="mt-4 pt-4 border-t border-gray-200 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div className="col-span-2 md:col-span-2"><span className="font-medium text-gray-600">Full Address:</span> <br />{studentData.fullAddress || studentData.address || studentData.village || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Village / City:</span> <br />{studentData.village || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Tehsil:</span> <br />{studentData.tehsil || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">District:</span> <br />{studentData.district || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Pincode:</span> <br />{studentData.pincode || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Track Bus:</span> <br />{studentData.trackBus || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Sponsorship Type:</span> <br />{studentData.sponsorshipType || 'Regular'}</div>
              <div><span className="font-medium text-gray-600">SSISM Group:</span> <br />{studentData.ssismGroup || 'N/A'}</div>
              <div><span className="font-medium text-gray-600">Semester / Batch:</span> <br />{studentData.currentSemester || 'N/A'} {studentData.batch ? `(${studentData.batch})` : ''}</div>
            </div>
          </div>

          {/* Academic History */}
          <div className="mt-6 bg-gray-50 rounded-lg p-6">
            <h5 className="font-semibold text-gray-700 mb-4">🎓 Academic History</h5>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="bg-white p-4 rounded border">
                <div className="font-medium text-gray-700 mb-2">Previous Education</div>
                <div><span className="text-gray-600">12th Percentage:</span> {studentData.twelfthPercentage || 'N/A'}%</div>
                <div><span className="text-gray-600">12th Board:</span> {studentData.twelfthBoard || 'N/A'}</div>
                <div><span className="text-gray-600">School:</span> {studentData.schoolName || 'N/A'}</div>
              </div>
              <div className="bg-white p-4 rounded border">
                <div className="font-medium text-gray-700 mb-2">Current Performance</div>
                <div><span className="text-gray-600">Current Level:</span> {currentLevel || 'N/A'}</div>
                <div><span className="text-gray-600">Completion Rate:</span> {studentData?.status || 'Active'}</div>
                <div><span className="text-gray-600">Semester:</span> {currentSemester}</div>
              </div>
            </div>
          </div>

          {/* Placement & Career Information */}
          <div className="mt-6 bg-green-50 rounded-lg p-6">
            <h5 className="font-semibold text-gray-700 mb-4">💼 Career & Placement</h5>
            {studentData.placedInfo?.companyName ? (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                <div><span className="font-medium text-gray-600">Company:</span> <br /><span className="font-semibold text-orange-600">{studentData.placedInfo.companyName}</span></div>
                <div><span className="font-medium text-gray-600">Position:</span> <br /><span className="font-semibold">{studentData.placedInfo.jobProfile}</span></div>
                <div><span className="font-medium text-gray-600">Package:</span> <br /><span className="font-semibold">{studentData.placedInfo.package || 'N/A'}</span></div>
                <div><span className="font-medium text-gray-600">Location:</span> <br /><span className="font-semibold">{studentData.placedInfo.location}</span></div>
                <div><span className="font-medium text-gray-600">Joining Date:</span> <br /><span className="font-semibold">{studentData.placedInfo.joiningDate ? new Date(studentData.placedInfo.joiningDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}</span></div>
                <div><span className="font-medium text-gray-600">Offer Letter:</span> <br /><span className={`font-semibold ${studentData.placedInfo.offerLetterURL ? 'text-orange-500' : 'text-red-600'}`}>{studentData.placedInfo.offerLetterURL ? '✓ Available' : '✗ Pending'}</span></div>
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="text-4xl mb-2">🎯</div>
                <div className="text-lg font-medium text-gray-700">Placement In Progress</div>
                <div className="text-sm text-gray-500 mt-1">Student is actively seeking placement opportunities</div>
                <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                  <div><span className="font-medium text-gray-600">Resume Status:</span> <br /><span className={`font-semibold ${studentData.resumeURL || studentData.resume ? 'text-orange-500' : 'text-red-600'}`}>{studentData.resumeURL || studentData.resume ? '✓ Ready' : '✗ Pending'}</span></div>
                  <div><span className="font-medium text-gray-600">Eligibility:</span> <br /><span className={`font-semibold ${studentData?.status === 'Placed' ? 'text-green-600' : 'text-yellow-600'}`}>{studentData?.status === 'Placed' ? '✓ Placed' : '⚠ In Progress'}</span></div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t bg-gray-50 rounded-b-xl">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              <div>Generated on: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
              <div className="mt-1">Academic Year: {new Date().getFullYear()}-{new Date().getFullYear() + 1}</div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium flex items-center gap-2"
              >
                🖨️ Print Report
              </button>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import { Chart } from 'react-google-charts';
import { Formik, Form } from 'formik';
import * as Yup from 'yup';
import InputField from '../../shared/form-fields/InputField';
import CryptoJS from 'crypto-js';

const SetPasswordModal = ({ isOpen, onClose, studentId, onSetPassword }) => {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
    if (password !== confirm) { toast.error("Passwords do not match"); return; }
    setLoading(true);
    try {
      await onSetPassword({ id: studentId, password }).unwrap();
      toast.success("Password set successfully");
      setPassword(""); setConfirm("");
      onClose();
    } catch (err) {
      toast.error(err?.data?.message || "Failed to set password");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl py-4 px-4 sm:px-6 w-full max-w-sm relative">
        <button onClick={onClose} className="absolute top-3 right-3 text-xl text-gray-400 hover:text-gray-700">&times;</button>
        <h2 className="text-lg font-semibold text-center mb-4 text-orange-500">Set Student Password</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="relative">
            <label className="block text-xs text-gray-500 mb-1">New Password</label>
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-400 pr-10"
              placeholder="Min. 6 characters"
              required
            />
            <button type="button" onClick={() => setShow(p => !p)}
              className="absolute right-3 top-[26px] text-gray-400 hover:text-gray-600 text-xs">
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Confirm Password</label>
            <input
              type={show ? "text" : "password"}
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-orange-400"
              placeholder="Re-enter password"
              required
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:flex-1 py-2 sm:py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer inline-flex items-center justify-center shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:flex-1 py-2 sm:py-2.5 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <MdLock size={16} />
              <span>{loading ? "Setting..." : "Set Password"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const UpdateEmailModal = ({ isOpen, onClose, studentData, onUpdate, isLoading }) => {
  const validationSchema = Yup.object({
    email: Yup.string()
      .email('Please enter a valid email address')
      .required('Email is required')
      .test('different', 'New email must be different from current email', function (value) {
        return value !== studentData?.email;
      })
  });

  const initialValues = {
    email: studentData?.email || ''
  };

  const handleSubmit = async (values, { setSubmitting }) => {
    try {
      await onUpdate({ id: studentData._id, email: values.email }).unwrap();
      toast.success('Email updated successfully!');
      onClose();
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to update email');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl py-4 px-4 sm:px-6 w-full max-w-lg relative max-h-[90vh] overflow-y-auto">
        <h2 className="text-xl sm:text-2xl font-semibold text-center mb-4 sm:mb-6 text-[var(--primary)]">Update Email</h2>

        <Formik
          initialValues={initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          enableReinitialize
        >
          {({ isSubmitting }) => (
            <Form>
              <div className="mb-4">
                <InputField
                  label="Current Email"
                  name="currentEmail"
                  value={studentData?.email || ''}
                  disabled
                  placeholder="Current email address"
                />
              </div>

              <div className="mb-4">
                <InputField
                  label="New Email Address"
                  name="email"
                  type="email"
                  placeholder="Enter new email address"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:flex-1 py-2 sm:py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-400 font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] shadow-2xs hover:shadow-xs cursor-pointer inline-flex items-center justify-center shrink-0"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:flex-1 py-2 sm:py-2.5 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <MdCheck size={16} />
                  <span>{isSubmitting ? 'Updating...' : 'Update Email'}</span>
                </button>
              </div>
            </Form>
          )}
        </Formik>

        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-xl text-gray-400 hover:text-gray-700"
        >
          &times;
        </button>
      </div>
    </div>
  );
};

const ShiftToUIUXModal = ({ isOpen, onClose, studentData, onConfirm, isLoading }) => {
  if (!isOpen) return null;

  const currentDept = studentData?.subDepartmentId?.departmentId?.name || (studentData?.withITEG ? "ITEG" : "Other");
  const currentSubDept = studentData?.subDepartmentId?.name || "General";
  const currentCourse = studentData?.course || "N/A";
  const currentYear = studentData?.year || "1st Year";
  const currentLevel = studentData?.currentLevelId?.name || "Level 1";
  const currentSubLevel = studentData?.currentSubLevelId?.name || "1A";

  const studentName = studentData?.fullName || `${studentData?.firstName || ""} ${studentData?.lastName || ""}`.trim() || "Student";
  const prKey = studentData?.studentId || studentData?.registrationNo || studentData?.enrollmentNo || "N/A";

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl py-5 px-5 sm:px-7 w-full max-w-lg relative shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          disabled={isLoading}
          className="absolute top-4 right-4 text-2xl text-gray-400 hover:text-gray-700 transition-colors disabled:opacity-50 cursor-pointer"
        >
          &times;
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <FaExchangeAlt size={18} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">Shift to ITEG — UI/UX</h2>
            <p className="text-xs text-gray-500">Department Transfer Confirmation</p>
          </div>
        </div>

        {/* Student Mini Card */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5 mb-4">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>Student Name:</span>
            <span className="font-semibold text-gray-800">{studentName}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>Student ID / Reg:</span>
            <span className="font-mono font-medium text-gray-700">{prKey}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>Course & Year:</span>
            <span className="font-medium text-gray-700">{currentCourse} • {currentYear}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Current Level:</span>
            <span className="font-semibold text-indigo-600">{currentLevel} ({currentSubLevel})</span>
          </div>
        </div>

        {/* Shift Mapping Visual */}
        <div className="grid grid-cols-11 items-center gap-2 bg-gradient-to-r from-gray-50 via-purple-50/50 to-indigo-50 border border-purple-100 rounded-xl p-3.5 mb-4">
          <div className="col-span-5 text-center">
            <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider block mb-0.5">Current Department</span>
            <div className="text-xs font-bold text-gray-800 truncate">{currentDept}</div>
            <div className="text-[11px] text-gray-600 truncate">{currentSubDept}</div>
          </div>
          <div className="col-span-1 flex justify-center text-purple-600">
            <FaExchangeAlt size={14} className="rotate-90 sm:rotate-0" />
          </div>
          <div className="col-span-5 text-center">
            <span className="text-[10px] uppercase font-bold text-purple-600 tracking-wider block mb-0.5">Target Department</span>
            <div className="text-xs font-bold text-purple-900 truncate">ITEG</div>
            <div className="text-[11px] font-semibold text-indigo-700 truncate">UI/UX</div>
          </div>
        </div>

        {/* Informational Alert */}
        <div className="bg-purple-50/60 border border-purple-200/70 rounded-xl p-3 mb-5 text-xs text-purple-900 leading-relaxed">
          <p className="font-semibold mb-1 flex items-center gap-1.5 text-purple-950">
            <span className="inline-block w-2 h-2 rounded-full bg-purple-600"></span>
            What happens next?
          </p>
          <ul className="list-disc list-inside space-y-1 text-purple-800/90 text-[11px]">
            <li>Student will be transferred to <strong>ITEG Department &rarr; UI/UX Sub-Department</strong>.</li>
            <li>Current level progress <strong>({currentSubLevel})</strong> will be mapped to UI/UX sublevels.</li>
            <li>Student will now appear in ITEG&apos;s UI/UX student list across all dashboards.</li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="w-full sm:flex-1 py-2.5 border border-gray-200 text-gray-700 bg-white hover:bg-slate-50 hover:border-gray-300 font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] cursor-pointer inline-flex items-center justify-center shrink-0 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className="w-full sm:flex-1 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 active:from-purple-800 active:to-indigo-800 text-white font-bold tracking-wider uppercase text-xs sm:text-sm rounded-xl transition-all duration-200 active:scale-[0.97] shadow-md hover:shadow-lg cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Shifting...</span>
              </>
            ) : (
              <>
                <MdCheck size={16} />
                <span>Confirm & Shift to UI/UX</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
