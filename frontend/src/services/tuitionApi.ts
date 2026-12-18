import api from './api';
import {
  AvailableSlot,
  PublicRegularOption,
  RegularScheduleSlot,
  School,
  SchoolTier,
  Stage,
  StudentDashboardData,
  TeacherScheduleItem,
  User,
} from '../types';

export const tuitionApi = {
  // Auth
  login: async (email: string, password: string) => {
    const res = await api.post<{ access_token: string; user: User }>('/auth/login', {
      email,
      password,
    });
    return res.data;
  },

  registerStudent: async (payload: {
    name: string;
    email: string;
    password: string;
    school_id: number;
    grade: number;
    curriculum: string;
    subjects: string[];
    start_date: string;
    regular_schedules?: RegularScheduleSlot[];
    pay_now?: boolean;
  }) => {
    const res = await api.post<{
      access_token: string;
      user: User;
      generated_regular_bookings: number;
    }>('/auth/register', payload);
    return res.data;
  },

  getProfile: async () => {
    const res = await api.get<User>('/auth/profile');
    return res.data;
  },

  // Schools
  getSchools: async () => {
    const res = await api.get<School[]>('/schools');
    return res.data;
  },

  createSchool: async (data: { name: string; tier: SchoolTier; description?: string }) => {
    const res = await api.post<School>('/schools', data);
    return res.data;
  },

  updateSchool: async (
    id: number,
    data: { name?: string; tier?: SchoolTier; description?: string }
  ) => {
    const res = await api.put<School>(`/schools/${id}`, data);
    return res.data;
  },

  deleteSchool: async (id: number) => {
    const res = await api.delete(`/schools/${id}`);
    return res.data;
  },

  // Teachers
  getTeachers: async () => {
    const res = await api.get<User[]>('/teachers');
    return res.data;
  },

  createTeacher: async (data: {
    name: string;
    email: string;
    password: string;
    stage: Stage;
    curriculums: string[];
    subjects: string[];
  }) => {
    const res = await api.post<User>('/teachers', data);
    return res.data;
  },

  updateMyTeacherProfile: async (data: {
    name?: string;
    stage: Stage;
    curriculums: string[];
    subjects: string[];
  }) => {
    const res = await api.put<User>('/teachers/me/profile', data);
    return res.data;
  },

  updateTeacherByAdmin: async (
    id: number,
    data: {
      name?: string;
      stage: Stage;
      curriculums: string[];
      subjects: string[];
      is_active?: boolean;
    }
  ) => {
    const res = await api.put<User>(`/teachers/${id}`, data);
    return res.data;
  },

  updateTeacherStatus: async (id: number, is_active: boolean) => {
    const res = await api.patch<User>(`/teachers/${id}/status`, { is_active });
    return res.data;
  },

  deleteTeacher: async (id: number) => {
    const res = await api.delete(`/teachers/${id}`);
    return res.data;
  },

  // Public Regular Options (for Registration page)
  getPublicRegularOptions: async (params: {
    grade: number;
    curriculum: string;
    subject: string;
    start_date?: string;
  }) => {
    const res = await api.get<PublicRegularOption[]>('/tuition/public/regular-options', {
      params,
    });
    return res.data;
  },

  // Student Dashboard, Payment, Regular Schedule, Add Class, Attend
  getStudentDashboard: async (monthYear?: string) => {
    const res = await api.get<StudentDashboardData>('/tuition/my-dashboard', {
      params: monthYear ? { month_year: monthYear } : undefined,
    });
    return res.data;
  },

  getAvailableSlots: async (params: {
    subject: string;
    start_date?: string;
    end_date?: string;
  }) => {
    const res = await api.get<AvailableSlot[]>('/tuition/schedules/available', { params });
    return res.data;
  },

  paySubscription: async (data: {
    student_id?: number;
    month_year?: string;
    start_date?: string;
  }) => {
    const res = await api.post('/tuition/subscriptions/pay', data);
    return res.data;
  },

  updateRegularSchedule: async (data: {
    regular_schedules: RegularScheduleSlot[];
    start_date?: string;
  }) => {
    const res = await api.put('/tuition/students/regular-schedule', data);
    return res.data;
  },

  addAdditionalClass: async (data: { teacher_schedule_id: number; subject: string }) => {
    const res = await api.post('/tuition/bookings/add-class', {
      ...data,
      class_type: 'ADDITIONAL',
    });
    return res.data;
  },

  attendClass: async (bookingId: number) => {
    const res = await api.post(`/tuition/bookings/${bookingId}/attend`);
    return res.data;
  },

  cancelBooking: async (bookingId: number) => {
    const res = await api.delete(`/tuition/bookings/${bookingId}`);
    return res.data;
  },

  // Teacher Schedules
  getMyTeacherSchedules: async (start_date?: string, end_date?: string) => {
    const res = await api.get<TeacherScheduleItem[]>('/tuition/schedules/my', {
      params: { start_date, end_date },
    });
    return res.data;
  },

  createTeacherSchedule: async (data: {
    teacher_id?: number;
    schedule_date: string;
    start_time: string;
    notes?: string;
    repeat_for_month?: boolean;
  }) => {
    const res = await api.post('/tuition/schedules', data);
    return res.data;
  },

  deleteTeacherSchedule: async (id: number) => {
    const res = await api.delete(`/tuition/schedules/${id}`);
    return res.data;
  },

  applyWeekToMonth: async (week_start: string) => {
    const res = await api.post<{
      message: string;
      weekly_slots: number;
      created_count: number;
    }>('/tuition/schedules/apply-week-to-month', { week_start });
    return res.data;
  },

  saveWeekSlots: async (
    week_start: string,
    slots: { schedule_date: string; start_time: string }[]
  ) => {
    const res = await api.put<{
      message: string;
      total_slots: number;
      added_count: number;
      removed_count: number;
    }>('/tuition/schedules/week', { week_start, slots });
    return res.data;
  },

  clearWeekSlots: async (week_start: string) => {
    const res = await api.delete<{
      message: string;
      cleared_count: number;
      kept_count: number;
    }>('/tuition/schedules/week', { params: { week_start } });
    return res.data;
  },

  // Admin
  getAdminOverview: async () => {
    const res = await api.get<{
      current_month: string;
      total_schools: number;
      total_teachers: number;
      total_students: number;
      active_paid_subscriptions: number;
      total_attended_sessions: number;
      upcoming_teacher_slots: number;
    }>('/tuition/admin/overview');
    return res.data;
  },

  getAdminStudents: async () => {
    const res = await api.get<any[]>('/tuition/admin/students');
    return res.data;
  },

  updateStudentStatus: async (id: number, is_active: boolean) => {
    const res = await api.patch(`/tuition/admin/students/${id}/status`, { is_active });
    return res.data;
  },

  deleteStudent: async (id: number) => {
    const res = await api.delete(`/tuition/admin/students/${id}`);
    return res.data;
  },
};
