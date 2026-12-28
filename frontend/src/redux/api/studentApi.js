import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import CryptoJS from "crypto-js";
import { API_BASE_URL } from "../../config/apiConfig";
import { resetStudentPortalTheme } from "../../utils/studentTheme";
import { triggerTwoFactorResetLogout } from "../../utils/twoFactorResetEvent";

const SECRET_KEY = import.meta.env.VITE_APP_SECRET_KEY || "ITEG@123";
const decrypt = (enc) => {
  try {
    if (!enc) return null;
    const decrypted = CryptoJS.AES.decrypt(enc, SECRET_KEY).toString(CryptoJS.enc.Utf8);
    return decrypted || enc;
  } catch {
    return enc || null;
  }
};

const rawStudentBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers) => {
    const token = decrypt(localStorage.getItem("studentToken"));
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

const studentBaseQueryWithAuth = async (args, api, extraOptions) => {
  const result = await rawStudentBaseQuery(args, api, extraOptions);
  if (result?.error?.status === 401) {
    if (result?.error?.data?.error === "TWO_FACTOR_RESET") {
      triggerTwoFactorResetLogout(result.error.data.message, false);
      return result;
    }
    console.warn("Student session expired (401). Logging out...");
    localStorage.removeItem("studentToken");
    localStorage.removeItem("studentRefreshToken");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    localStorage.removeItem("studentData");
    resetStudentPortalTheme();
    window.location.href = "/login";
  }
  return result;
};

export const studentApi = createApi({
  reducerPath: "studentApi",
  baseQuery: studentBaseQueryWithAuth,
  tagTypes: ["StudentProfile", "StudentTasks", "StudentHistory", "StudentSnapshots", "StudentEvents", "StudentFeedback", "FeedbackQuestions", "FeedbackSlots"],
  endpoints: (builder) => ({

    getMyStudentProfile: builder.query({
      query: () => ({ url: "/student-auth/me", method: "GET" }),
      providesTags: ["StudentProfile"],
    }),

    updateMyStudentProfile: builder.mutation({
      query: (data) => ({ url: "/student-auth/me/profile", method: "PATCH", body: data }),
      invalidatesTags: ["StudentProfile"],
    }),

    updateMyStudentProfileImage: builder.mutation({
      query: ({ image }) => ({ url: "/student-auth/me/profile-image", method: "PATCH", body: { image } }),
      invalidatesTags: ["StudentProfile"],
    }),

    changeMyStudentPassword: builder.mutation({
      query: (data) => ({ url: "/student-auth/me/change-password", method: "PATCH", body: data }),
    }),

    getMyStudentTasks: builder.query({
      query: (params = "") => ({ url: `/student-auth/me/tasks${params ? `?${params}` : ""}`, method: "GET" }),
      providesTags: ["StudentTasks"],
    }),

    updateMyStudentTaskStatus: builder.mutation({
      query: ({ taskId, status }) => ({
        url: `/student-auth/me/tasks/${taskId}`,
        method: "PATCH",
        body: { status },
      }),
      async onQueryStarted({ taskId, status }, { dispatch, getState, queryFulfilled }) {
        const applyTaskPatch = (draft) => {
          if (!draft) return;
          const syncList = (list) => {
            if (!Array.isArray(list)) return;
            const target = list.find((t) => String(t._id) === String(taskId));
            if (target) {
              target.status = status;
              if (status === "inProgress" && !target.startedAt) {
                target.startedAt = new Date().toISOString();
              }
            }
          };

          syncList(draft.tasks);
          if (draft.groupedBySubject) {
            Object.values(draft.groupedBySubject).forEach((grp) => syncList(grp?.tasks));
          }
          if (draft.currentLevel) {
            syncList(draft.currentLevel.tasks);
            if (draft.currentLevel.groupedBySubject) {
              Object.values(draft.currentLevel.groupedBySubject).forEach((grp) => syncList(grp?.tasks));
            }
          }

          if (Array.isArray(draft.tasks)) {
            const completed = draft.tasks.filter((t) => t.status === "completed").length;
            const pending = draft.tasks.filter((t) => t.status === "pending").length;
            const inProgress = draft.tasks.filter((t) => t.status === "inProgress").length;
            draft.completedTasks = completed;
            draft.pendingTasks = pending;
            draft.inProgressTasks = inProgress;
            if (draft.currentLevel) {
              draft.currentLevel.completedTasks = completed;
              draft.currentLevel.pendingTasks = pending;
              draft.currentLevel.inProgressTasks = inProgress;
            }
          }
        };

        const patches = [];
        try {
          const cachedEntries = studentApi.util.selectInvalidatedBy(getState(), [{ type: "StudentTasks" }]);
          const seenKeys = new Set();

          cachedEntries.forEach(({ endpointName, originalArgs }) => {
            if (endpointName === "getMyStudentTasks") {
              const key = JSON.stringify(originalArgs ?? null);
              if (!seenKeys.has(key)) {
                seenKeys.add(key);
                patches.push(dispatch(studentApi.util.updateQueryData("getMyStudentTasks", originalArgs, applyTaskPatch)));
              }
            }
          });

          if (!seenKeys.has("null")) {
            patches.push(dispatch(studentApi.util.updateQueryData("getMyStudentTasks", undefined, applyTaskPatch)));
          }
        } catch {
          patches.push(dispatch(studentApi.util.updateQueryData("getMyStudentTasks", undefined, applyTaskPatch)));
        }

        try {
          await queryFulfilled;
        } catch {
          patches.forEach((p) => p?.undo?.());
        }
      },
      invalidatesTags: ["StudentTasks", "StudentHistory", "StudentEvents"],
    }),

    getMyStudentLevelHistory: builder.query({
      query: () => ({ url: "/student-auth/me/level-history", method: "GET" }),
      providesTags: ["StudentHistory"],
    }),

    getMyStudentSyllabus: builder.query({
      query: () => ({ url: "/student-auth/me/syllabus", method: "GET" }),
      providesTags: ["StudentTasks", "StudentHistory"],
    }),

    getMyStudentSnapshots: builder.query({
      query: (params = "") => ({ url: `/student-auth/me/snapshots${params ? `?${params}` : ""}`, method: "GET" }),
      providesTags: ["StudentSnapshots"],
    }),

    getMyStudentEventLog: builder.query({
      query: (params = "") => ({ url: `/student-auth/me/event-log${params ? `?${params}` : ""}`, method: "GET" }),
      providesTags: ["StudentEvents"],
    }),

    // Phase 3 — Permissions
    applyMyPermission: builder.mutation({
      query: (data) => ({ url: "/student-auth/me/permissions", method: "POST", body: data }),
      invalidatesTags: ["StudentProfile", "StudentEvents"],
    }),

    updateMyPermission: builder.mutation({
      query: ({ permissionId, ...data }) => ({
        url: `/student-auth/me/permissions/${permissionId}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["StudentProfile", "StudentEvents"],
    }),

    getMyPermissions: builder.query({
      query: () => ({ url: "/student-auth/me/permissions", method: "GET" }),
      providesTags: ["StudentProfile"],
    }),

    getFaculties: builder.query({
      query: (arg) => ({
        url: arg?.excludeLeadership
          ? "/student-auth/faculties?excludeLeadership=true"
          : "/student-auth/faculties",
        method: "GET",
      }),
    }),

    // Phase 3 — Documents
    uploadMyExtraDocument: builder.mutation({
      query: (data) => ({ url: "/student-auth/me/extra-documents", method: "POST", body: data }),
      invalidatesTags: ["StudentProfile", "StudentEvents"],
    }),

    getMyExtraDocuments: builder.query({
      query: () => ({ url: "/student-auth/me/extra-documents", method: "GET" }),
      providesTags: ["StudentProfile"],
    }),

    // Phase 4 — Placement + Report Card
    getMyPlacement: builder.query({
      query: () => ({ url: "/student-auth/me/placement", method: "GET" }),
      providesTags: ["StudentProfile"],
    }),

    getMyReportCard: builder.query({
      query: () => ({ url: "/student-auth/me/report-card", method: "GET" }),
      providesTags: ["StudentProfile"],
    }),

    // Phase 5 — Teacher Feedback, Questions & Slots
    getStudentFeedbackQuestions: builder.query({
      query: (teacherIdsArg) => {
        const ids = Array.isArray(teacherIdsArg)
          ? teacherIdsArg.filter(Boolean)
          : teacherIdsArg
          ? [teacherIdsArg]
          : [];
        return {
          url:
            ids.length > 1
              ? `/feedback/questions?activeOnly=true&teacherIds=${encodeURIComponent(ids.join(","))}`
              : ids.length === 1
              ? `/feedback/questions?activeOnly=true&teacherId=${encodeURIComponent(ids[0])}`
              : "/feedback/questions?activeOnly=true",
          method: "GET",
        };
      },
      providesTags: (result, error, teacherIdsArg) => {
        const key = Array.isArray(teacherIdsArg)
          ? teacherIdsArg.filter(Boolean).sort().join(",")
          : teacherIdsArg;
        return [{ type: "FeedbackQuestions", id: key || "ALL" }];
      },
      keepUnusedDataFor: 60,
    }),

    getStudentFeedbackSlots: builder.query({
      query: () => ({ url: "/feedback/slots?activeOnly=true", method: "GET" }),
      providesTags: ["FeedbackSlots"],
      keepUnusedDataFor: 30,
    }),

    getMyFeedbacks: builder.query({
      query: () => ({ url: "/feedback/student/my", method: "GET" }),
      providesTags: ["StudentFeedback"],
    }),

    submitMyFeedback: builder.mutation({
      query: (body) => ({
        url: "/feedback/student",
        method: "POST",
        body,
      }),
      invalidatesTags: ["StudentFeedback"],
    }),

  }),
});

export const {
  useGetMyStudentProfileQuery,
  useUpdateMyStudentProfileMutation,
  useUpdateMyStudentProfileImageMutation,
  useChangeMyStudentPasswordMutation,
  useGetMyStudentTasksQuery,
  useUpdateMyStudentTaskStatusMutation,
  useGetMyStudentLevelHistoryQuery,
  useGetMyStudentSyllabusQuery,
  useGetMyStudentSnapshotsQuery,
  useGetMyStudentEventLogQuery,
  useApplyMyPermissionMutation,
  useUpdateMyPermissionMutation,
  useGetMyPermissionsQuery,
  useGetFacultiesQuery,
  useUploadMyExtraDocumentMutation,
  useGetMyExtraDocumentsQuery,
  useGetMyPlacementQuery,
  useGetMyReportCardQuery,
  useGetStudentFeedbackQuestionsQuery,
  useGetStudentFeedbackSlotsQuery,
  useGetMyFeedbacksQuery,
  useSubmitMyFeedbackMutation,
} = studentApi;
