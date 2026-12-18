import {
  MAX_CURRICULUMS_PER_TEACHER,
  MAX_GRADES_PER_TEACHER,
  MAX_STUDENTS_PER_SLOT,
  MAX_SUBJECTS_PER_TEACHER,
  Stage,
} from '../common/constants';
import { AttendanceStatus, ClassBooking } from '../entities/class-booking.entity';
import { TeacherProfile } from '../entities/teacher-profile.entity';
import { TeacherSchedule } from '../entities/teacher-schedule.entity';

export interface SlotCandidate {
  studentId?: number;
  stage: Stage;
  grade: number;
  curriculum: string;
  subject: string;
}

export interface SlotEvaluation {
  eligible: boolean;
  available: boolean;
  already_booked: boolean;
  reason?: string;
  booked_count: number;
  max_capacity: number;
  slots_left: number;
  composition: {
    stage: string | null;
    grades: number[];
    curriculums: string[];
    subjects: string[];
  };
}

export function evaluateSlotForStudent(
  schedule: TeacherSchedule,
  teacherProfile: TeacherProfile | undefined,
  bookings: ClassBooking[],
  candidate: SlotCandidate,
): SlotEvaluation {
  const activeBookings = (bookings || []).filter(
    (b) =>
      b.attendance_status === AttendanceStatus.BOOKED ||
      b.attendance_status === AttendanceStatus.ATTENDED,
  );

  const distinctStudentIds = new Set<number>(activeBookings.map((b) => b.student_id));
  const maxCapacity = schedule.max_capacity || MAX_STUDENTS_PER_SLOT;
  const bookedCount = distinctStudentIds.size;
  const slotsLeft = Math.max(0, maxCapacity - bookedCount);

  const existingSubjects = new Set<string>(activeBookings.map((b) => b.subject));
  const existingCurriculums = new Set<string>();
  const existingGrades = new Set<number>();
  const existingStages = new Set<string>();

  for (const b of activeBookings) {
    const sp = b.student?.studentProfile;
    if (sp) {
      if (sp.curriculum) existingCurriculums.add(sp.curriculum);
      if (sp.grade != null) existingGrades.add(Number(sp.grade));
      if (sp.stage) existingStages.add(sp.stage);
    }
  }

  const composition = {
    stage: Array.from(existingStages)[0] || teacherProfile?.stage || null,
    grades: Array.from(existingGrades).sort((a, b) => a - b),
    curriculums: Array.from(existingCurriculums),
    subjects: Array.from(existingSubjects),
  };

  if (!teacherProfile) {
    return {
      eligible: false,
      available: false,
      already_booked: false,
      reason: 'Teacher profile not configured',
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  // 1. Check Teacher Profile Qualification Match (Stage: SD / SMP / SMA, Curriculum, Subject)
  // Note: For SD (grades 1-6), the system dynamically limits each schedule slot to max 3 different grades.
  const teacherCurriculums = teacherProfile.curriculums || [];
  const teacherSubjects = teacherProfile.subjects || [];

  if (teacherProfile.stage !== candidate.stage) {
    return {
      eligible: false,
      available: false,
      already_booked: false,
      reason: `Teacher handles stage ${teacherProfile.stage}, not ${candidate.stage}`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  if (!teacherCurriculums.includes(candidate.curriculum)) {
    return {
      eligible: false,
      available: false,
      already_booked: false,
      reason: `Teacher does not cover curriculum "${candidate.curriculum}"`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  if (!teacherSubjects.includes(candidate.subject)) {
    return {
      eligible: false,
      available: false,
      already_booked: false,
      reason: `Teacher does not teach ${candidate.subject}`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  // 2. Check if already booked by this student
  const alreadyBooked =
    candidate.studentId != null && distinctStudentIds.has(candidate.studentId);
  if (alreadyBooked) {
    return {
      eligible: true,
      available: false,
      already_booked: true,
      reason: 'You are already booked in this session slot',
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  // 3. Check 5-student capacity
  if (bookedCount >= maxCapacity) {
    return {
      eligible: true,
      available: false,
      already_booked: false,
      reason: `Slot is full (${bookedCount}/${maxCapacity} students)`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: 0,
      composition,
    };
  }

  // 4. Enforce per-slot dynamic constraints (1 stage, max 3 grades, max 2 curriculums, max 2 subjects)
  const nextStages = new Set(existingStages);
  nextStages.add(candidate.stage);
  if (nextStages.size > 1) {
    return {
      eligible: true,
      available: false,
      already_booked: false,
      reason: 'Slot already contains students from a different school stage',
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  const nextGrades = new Set(existingGrades);
  nextGrades.add(Number(candidate.grade));
  if (nextGrades.size > MAX_GRADES_PER_TEACHER) {
    const currentGradeList = Array.from(existingGrades)
      .sort((a, b) => a - b)
      .join(', ');
    return {
      eligible: true,
      available: false,
      already_booked: false,
      reason: `Slot already has ${MAX_GRADES_PER_TEACHER} different grades (${currentGradeList}) in ${candidate.stage} — Grade ${candidate.grade} cannot join`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  const nextCurriculums = new Set(existingCurriculums);
  nextCurriculums.add(candidate.curriculum);
  if (nextCurriculums.size > MAX_CURRICULUMS_PER_TEACHER) {
    return {
      eligible: true,
      available: false,
      already_booked: false,
      reason: `Slot already has ${MAX_CURRICULUMS_PER_TEACHER} different curriculums`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  const nextSubjects = new Set(existingSubjects);
  nextSubjects.add(candidate.subject);
  if (nextSubjects.size > MAX_SUBJECTS_PER_TEACHER) {
    return {
      eligible: true,
      available: false,
      already_booked: false,
      reason: `Slot already has ${MAX_SUBJECTS_PER_TEACHER} different subjects`,
      booked_count: bookedCount,
      max_capacity: maxCapacity,
      slots_left: slotsLeft,
      composition,
    };
  }

  return {
    eligible: true,
    available: true,
    already_booked: false,
    booked_count: bookedCount,
    max_capacity: maxCapacity,
    slots_left: slotsLeft,
    composition,
  };
}
