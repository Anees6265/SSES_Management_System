import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import CryptoJS from "crypto-js";
import { API_BASE_URL } from "../../config/apiConfig";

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
    console.warn("Student session expired (401). Logging out...");
    localStorage.removeItem("studentToken");
    localStorage.removeItem("studentRefreshToken");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    localStorage.removeItem("studentData");
    window.location.href = "/login";
  }
  return result;
};

export const studentApi = createApi({
  reducerPath: "studentApi",
  baseQuery: studentBaseQueryWithAuth,
  tagTypes: ["StudentProfile", "StudentTasks", "StudentHistory", "StudentSnapshots", "StudentEvents"],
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
      invalidatesTags: ["StudentTasks", "StudentEvents"],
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
      query: () => ({ url: "/student-auth/faculties", method: "GET" }),
    }),

    // Phase 3 — Documents
    uploadMyExtraDocument: builder.mutation({
      query: (data) => ({ url: "/student-auth/me/extra-documents", method: "POST", body: data }),
      invalidatesTags: ["StudentProfile"],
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
} = studentApi;
