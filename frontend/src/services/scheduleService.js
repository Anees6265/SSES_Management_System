import api from "../utils/axiosInstance";

export const scheduleService = {
  // Fetch all schedules with optional filters (search, startDate, endDate, status, departmentId, department, templateType, page, limit)
  async getAllSchedules(params = {}) {
    const response = await api.get("/schedules", { params });
    return response.data;
  },

  // Get a single schedule by ID
  async getScheduleById(id) {
    const response = await api.get(`/schedules/${id}`);
    return response.data;
  },

  // Create a new daily schedule
  async createSchedule(data) {
    const response = await api.post("/schedules", data);
    return response.data;
  },

  // Update an existing schedule
  async updateSchedule(id, data) {
    const response = await api.put(`/schedules/${id}`, data);
    return response.data;
  },

  // Delete a schedule
  async deleteSchedule(id) {
    const response = await api.delete(`/schedules/${id}`);
    return response.data;
  },

  // Duplicate an existing schedule for a new date
  async duplicateSchedule(id, payload) {
    const response = await api.post(`/schedules/${id}/duplicate`, payload);
    return response.data;
  },

  // Mark a published schedule as downloaded or copied (clears new-row highlight)
  async markScheduleExported(id, mode = "download") {
    const response = await api.patch(`/schedules/${id}/mark-exported`, { mode });
    return response.data;
  },

  // Get list of active faculty / staff (optionally filtered by departmentId/department)
  async getFacultyList(params = {}) {
    const response = await api.get("/schedules/faculty/list", { params });
    return response.data;
  },

  // Get default schedule template and presets (optionally filtered by departmentId/department/templateType)
  async getDefaultTemplate(params = {}) {
    const response = await api.get("/schedules/template/defaults", { params });
    return response.data;
  },
};

export default scheduleService;
