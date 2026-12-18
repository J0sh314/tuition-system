export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';
export type Stage = 'SD' | 'SMP' | 'SMA';
export type SchoolTier = 'TIER_1' | 'TIER_2' | 'TIER_3';
export type ClassType = 'REGULAR' | 'ADDITIONAL';
export type AttendanceStatus = 'BOOKED' | 'ATTENDED' | 'CANCELLED' | 'EXPIRED';

export const SUBJECTS = ['Math', 'Physics', 'Bio', 'Chem'] as const;
export const CURRICULUMS = ['Nasional', 'Cambridge', 'IB'] as const;

export const STAGE_GRADES: Record<Stage, number[]> = {
  SD: [1, 2, 3, 4, 5, 6],
  SMP: [7, 8, 9],
  SMA: [10, 11, 12],
};

export const TIME_SLOTS = [
  { start_time: '12:00', end_time: '13:30', label: '12:00 - 13:30' },
  { start_time: '13:30', end_time: '15:00', label: '13:30 - 15:00' },
  { start_time: '15:00', end_time: '16:30', label: '15:00 - 16:30' },
  { start_time: '16:30', end_time: '18:00', label: '16:30 - 18:00' },
] as const;

export const WORKING_DAYS = [
  { day: 1, short: 'M', name: 'Monday' },
  { day: 2, short: 'T', name: 'Tuesday' },
  { day: 3, short: 'W', name: 'Wednesday' },
  { day: 4, short: 'Th', name: 'Thursday' },
  { day: 5, short: 'Fr', name: 'Friday' },
] as const;

export const MIN_WEEKLY_TEACHER_SLOTS = 15;

export const SCHOOL_TIER_META: Record<SchoolTier, { label: string; color: string }> = {
  TIER_1: { label: 'Tier 1 (High Difficulty)', color: 'volcano' },
  TIER_2: { label: 'Tier 2 (Standard)', color: 'blue' },
  TIER_3: { label: 'Tier 3 (Light)', color: 'green' },
};

export interface School {
  id: number;
  name: string;
  tier: SchoolTier;
  description: string | null;
}

export interface TeacherProfile {
  id: number;
  user_id: number;
  stage: Stage;
  grades: number[];
  curriculums: string[];
  subjects: string[];
  max_students_per_slot: number;
}

export interface RegularScheduleSlot {
  day_of_week: number;
  start_time: string;
  subject: string;
  teacher_id?: number;
}

export interface StudentProfile {
  id: number;
  user_id: number;
  school_id: number | null;
  stage: Stage;
  grade: number;
  curriculum: string;
  subjects: string[];
  start_date: string;
  regular_schedules: RegularScheduleSlot[] | null;
  school?: School | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  teacherProfile?: TeacherProfile;
  studentProfile?: StudentProfile;
}

export interface MonthlySubscription {
  id: number;
  student_id: number;
  month_year: string;
  start_date: string;
  expires_at: string;
  total_quota: number;
  used_quota: number;
  payment_status: 'PAID' | 'UNPAID';
  paid_at: string | null;
  is_expired: boolean;
  remaining_quota: number;
  forfeited_quota: number;
}

export interface StudentBookingItem {
  id: number;
  teacher_schedule_id: number;
  schedule_date: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  teacher_id: number;
  teacher_name: string;
  subject: string;
  class_type: ClassType;
  attendance_status: AttendanceStatus;
  attended_at: string | null;
  month_year: string | null;
}

export interface StudentDashboardData {
  user: User;
  current_month: string;
  current_subscription: MonthlySubscription | null;
  subscriptions: MonthlySubscription[];
  bookings: StudentBookingItem[];
}

export interface AvailableSlot {
  id: number;
  teacher_id: number;
  teacher_name: string;
  teacher_subjects: string[];
  teacher_curriculums: string[];
  teacher_grades: number[];
  teacher_stage: Stage;
  schedule_date: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  subject: string;
  status: 'AVAILABLE' | 'FULL';
  available: boolean;
  already_booked: boolean;
  reason: string | null;
  booked_count: number;
  max_capacity: number;
  slots_left: number;
}

export interface PublicRegularOption {
  key: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  teacher_id: number;
  teacher_name: string;
  subject: string;
  available_dates: number;
  total_dates: number;
  sample_slots_left: number;
  is_available: boolean;
}

export interface TeacherScheduleStudent {
  booking_id: number;
  student_id: number;
  student_name: string;
  student_email: string;
  stage: Stage;
  grade: number;
  curriculum: string;
  school_name: string;
  school_tier: SchoolTier | null;
  subject: string;
  class_type: ClassType;
  attendance_status: AttendanceStatus;
  attended_at: string | null;
}

export interface TeacherScheduleItem {
  id: number;
  teacher_id: number;
  schedule_date: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  max_capacity: number;
  booked_count: number;
  status: 'AVAILABLE' | 'FULL';
  notes: string | null;
  students: TeacherScheduleStudent[];
}

export function getStageFromGrade(grade: number): Stage {
  if (grade >= 1 && grade <= 6) return 'SD';
  if (grade >= 7 && grade <= 9) return 'SMP';
  return 'SMA';
}

export function getErrorMessage(error: any, fallback = 'Operation failed'): string {
  const msg = error?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(', ');
  if (typeof msg === 'string' && msg) return msg;
  return fallback;
}
