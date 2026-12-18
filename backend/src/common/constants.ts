import { BadRequestException } from '@nestjs/common';

export const SUBJECTS = ['Math', 'Physics', 'Bio', 'Chem'] as const;
export type SubjectType = (typeof SUBJECTS)[number];

export const CURRICULUMS = ['Nasional', 'Cambridge', 'IB'] as const;
export type CurriculumType = (typeof CURRICULUMS)[number];

export enum Stage {
  SD = 'SD',
  SMP = 'SMP',
  SMA = 'SMA',
}

export const STAGE_GRADES: Record<Stage, number[]> = {
  [Stage.SD]: [1, 2, 3, 4, 5, 6],
  [Stage.SMP]: [7, 8, 9],
  [Stage.SMA]: [10, 11, 12],
};

export interface TimeSlotDef {
  start_time: string;
  end_time: string;
  label: string;
}

// 5 working days (Mon-Fri), 12:00 - 18:00, 1.5 hours per session
export const TIME_SLOTS: TimeSlotDef[] = [
  { start_time: '12:00', end_time: '13:30', label: '12:00 - 13:30' },
  { start_time: '13:30', end_time: '15:00', label: '13:30 - 15:00' },
  { start_time: '15:00', end_time: '16:30', label: '15:00 - 16:30' },
  { start_time: '16:30', end_time: '18:00', label: '16:30 - 18:00' },
];

export const VALID_START_TIMES = TIME_SLOTS.map((s) => s.start_time);

export const DAY_LABELS: Record<number, { short: string; name: string }> = {
  1: { short: 'M', name: 'Monday' },
  2: { short: 'T', name: 'Tuesday' },
  3: { short: 'W', name: 'Wednesday' },
  4: { short: 'Th', name: 'Thursday' },
  5: { short: 'Fr', name: 'Friday' },
};

export const MAX_STUDENTS_PER_SLOT = 5;
export const MAX_GRADES_PER_TEACHER = 3;
export const MAX_CURRICULUMS_PER_TEACHER = 2;
export const MAX_SUBJECTS_PER_TEACHER = 2;
export const MONTHLY_SESSION_QUOTA = 8;
export const REGULAR_SESSIONS_PER_WEEK = 2;
export const MIN_WEEKLY_SLOTS_PER_TEACHER = 15;

export function getStageFromGrade(grade: number): Stage {
  if (grade >= 1 && grade <= 6) return Stage.SD;
  if (grade >= 7 && grade <= 9) return Stage.SMP;
  if (grade >= 10 && grade <= 12) return Stage.SMA;
  throw new BadRequestException(`Invalid grade ${grade}. Must be between 1 and 12.`);
}

export function getTimeSlotByStart(startTime: string): TimeSlotDef {
  const slot = TIME_SLOTS.find((s) => s.start_time === startTime);
  if (!slot) {
    throw new BadRequestException(
      `Invalid start_time "${startTime}". Valid 1.5h slots (12:00-18:00): ${VALID_START_TIMES.join(', ')}`,
    );
  }
  return slot;
}

export function validateTeacherQualifications(
  stage: Stage,
  curriculums: string[],
  subjects: string[],
): void {
  if (!Object.values(Stage).includes(stage)) {
    throw new BadRequestException(`Invalid stage "${stage}". Must be SD, SMP, or SMA.`);
  }

  const uniqueCurriculums = Array.from(new Set(curriculums.map((c) => c.trim()).filter(Boolean)));
  if (uniqueCurriculums.length === 0) {
    throw new BadRequestException('Teacher must have at least 1 curriculum.');
  }
  if (uniqueCurriculums.length > MAX_CURRICULUMS_PER_TEACHER) {
    throw new BadRequestException(
      `Teacher can handle at most ${MAX_CURRICULUMS_PER_TEACHER} different curriculums.`,
    );
  }

  const uniqueSubjects = Array.from(new Set(subjects));
  if (uniqueSubjects.length === 0) {
    throw new BadRequestException('Teacher must have at least 1 subject.');
  }
  if (uniqueSubjects.length > MAX_SUBJECTS_PER_TEACHER) {
    throw new BadRequestException(
      `Teacher can handle at most ${MAX_SUBJECTS_PER_TEACHER} different subjects.`,
    );
  }
  for (const subj of uniqueSubjects) {
    if (!SUBJECTS.includes(subj as SubjectType)) {
      throw new BadRequestException(
        `Invalid subject "${subj}". Allowed subjects: ${SUBJECTS.join(', ')}`,
      );
    }
  }
}

export function parseLocalDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new BadRequestException(`Invalid date format "${dateStr}". Use YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(year, month, day);
}

export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayLocalStr(): string {
  return formatLocalDate(new Date());
}

/** Returns 1 (Mon) .. 5 (Fri). Throws BadRequestException if Saturday (6) or Sunday (0). */
export function getWorkingDayOfWeek(dateStr: string): number {
  const d = parseLocalDate(dateStr);
  const dow = d.getDay(); // 0=Sun, 1=Mon ... 5=Fri, 6=Sat
  if (dow === 0 || dow === 6) {
    throw new BadRequestException(
      `Date ${dateStr} is a weekend. Working days are Monday to Friday (5 days).`,
    );
  }
  return dow;
}

export function getMonthBounds(dateStr: string): {
  monthYear: string;
  firstDay: string;
  lastDay: string;
} {
  const d = parseLocalDate(dateStr);
  const y = d.getFullYear();
  const m = d.getMonth();
  const monthYear = `${y}-${String(m + 1).padStart(2, '0')}`;
  const firstDay = formatLocalDate(new Date(y, m, 1));
  const lastDay = formatLocalDate(new Date(y, m + 1, 0));
  return { monthYear, firstDay, lastDay };
}
