import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual } from 'typeorm';
import { User, UserRole } from '../entities/user.entity';
import { StudentProfile, RegularScheduleSlot } from '../entities/student-profile.entity';
import { TeacherProfile } from '../entities/teacher-profile.entity';
import {
  MonthlySubscription,
  PaymentStatus,
} from '../entities/monthly-subscription.entity';
import { TeacherSchedule } from '../entities/teacher-schedule.entity';
import {
  ClassBooking,
  ClassType,
  AttendanceStatus,
} from '../entities/class-booking.entity';
import { School } from '../entities/school.entity';
import {
  MAX_STUDENTS_PER_SLOT,
  MIN_WEEKLY_SLOTS_PER_TEACHER,
  MONTHLY_SESSION_QUOTA,
  REGULAR_SESSIONS_PER_WEEK,
  Stage,
  SUBJECTS,
  SubjectType,
  formatLocalDate,
  getMonthBounds,
  getStageFromGrade,
  getTimeSlotByStart,
  getWorkingDayOfWeek,
  parseLocalDate,
  todayLocalStr,
} from '../common/constants';
import { evaluateSlotForStudent } from './slot-validator.util';

@Injectable()
export class TuitionService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private readonly studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(TeacherProfile)
    private readonly teacherProfileRepo: Repository<TeacherProfile>,
    @InjectRepository(MonthlySubscription)
    private readonly subscriptionRepo: Repository<MonthlySubscription>,
    @InjectRepository(TeacherSchedule)
    private readonly scheduleRepo: Repository<TeacherSchedule>,
    @InjectRepository(ClassBooking)
    private readonly bookingRepo: Repository<ClassBooking>,
    @InjectRepository(School)
    private readonly schoolRepo: Repository<School>,
  ) {}

  enrichSubscription(sub: MonthlySubscription | null) {
    if (!sub) return null;
    const today = todayLocalStr();
    const isExpired = today > sub.expires_at;
    const unused = Math.max(0, sub.total_quota - sub.used_quota);
    return {
      ...sub,
      is_expired: isExpired,
      remaining_quota: isExpired ? 0 : unused,
      forfeited_quota: isExpired ? unused : 0,
    };
  }

  /**
   * Public or authenticated check for available teacher slots matching student criteria.
   */
  async findAvailableSlots(params: {
    studentId?: number;
    stage: Stage;
    grade: number;
    curriculum: string;
    subject: string;
    startDate?: string;
    endDate?: string;
  }) {
    if (!SUBJECTS.includes(params.subject as SubjectType)) {
      throw new BadRequestException(`Invalid subject "${params.subject}"`);
    }

    const fromDate = params.startDate || todayLocalStr();
    const bounds = getMonthBounds(fromDate);
    const toDate = params.endDate || bounds.lastDay;

    const schedules = await this.scheduleRepo.find({
      where: {
        schedule_date: Between(fromDate, toDate),
      },
      relations: [
        'teacher',
        'teacher.teacherProfile',
        'bookings',
        'bookings.student',
        'bookings.student.studentProfile',
      ],
      order: { schedule_date: 'ASC', start_time: 'ASC' },
    });

    const results = [];
    for (const sched of schedules) {
      if (!sched.teacher || !sched.teacher.is_active) continue;
      const evalResult = evaluateSlotForStudent(
        sched,
        sched.teacher.teacherProfile,
        sched.bookings || [],
        {
          studentId: params.studentId,
          stage: params.stage,
          grade: Number(params.grade),
          curriculum: params.curriculum,
          subject: params.subject,
        },
      );

      if (!evalResult.eligible) continue;

      results.push({
        id: sched.id,
        teacher_id: sched.teacher_id,
        teacher_name: sched.teacher.name,
        teacher_subjects: sched.teacher.teacherProfile?.subjects || [],
        teacher_curriculums: sched.teacher.teacherProfile?.curriculums || [],
        teacher_grades: sched.teacher.teacherProfile?.grades || [],
        teacher_stage: sched.teacher.teacherProfile?.stage,
        schedule_date: sched.schedule_date,
        day_of_week: sched.day_of_week,
        start_time: sched.start_time,
        end_time: sched.end_time,
        subject: params.subject,
        status: evalResult.available ? 'AVAILABLE' : 'FULL',
        available: evalResult.available,
        already_booked: evalResult.already_booked,
        reason: evalResult.reason || null,
        booked_count: evalResult.booked_count,
        max_capacity: evalResult.max_capacity,
        slots_left: evalResult.slots_left,
        composition: evalResult.composition,
      });
    }

    return results;
  }

  /**
   * Public weekly summary of available recurring slots (Mon-Sat x 4 time slots)
   * used during Student Registration to pick their 2 Regular Schedule slots.
   */
  async findPublicRegularSlotOptions(params: {
    grade: number;
    curriculum: string;
    subject: string;
    startDate?: string;
  }) {
    const stage = getStageFromGrade(Number(params.grade));
    const start = params.startDate || todayLocalStr();
    const { lastDay } = getMonthBounds(start);
    const slots = await this.findAvailableSlots({
      stage,
      grade: Number(params.grade),
      curriculum: params.curriculum,
      subject: params.subject,
      startDate: start,
      endDate: lastDay,
    });

    // Group by (day_of_week, start_time, teacher_id) so student sees clean weekly regular options
    const map = new Map<
      string,
      {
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
    >();

    for (const s of slots) {
      const key = `${s.day_of_week}-${s.start_time}-${s.teacher_id}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          day_of_week: s.day_of_week,
          start_time: s.start_time,
          end_time: s.end_time,
          teacher_id: s.teacher_id,
          teacher_name: s.teacher_name,
          subject: params.subject,
          available_dates: s.available ? 1 : 0,
          total_dates: 1,
          sample_slots_left: s.slots_left,
          is_available: s.available,
        });
      } else {
        existing.total_dates += 1;
        if (s.available) {
          existing.available_dates += 1;
          existing.is_available = true;
        }
        existing.sample_slots_left = Math.min(existing.sample_slots_left, s.slots_left);
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time),
    );
  }

  /**
   * Teacher creates their own personal schedule slot (Mon-Sat, 12:00-18:00, 1.5h).
   * Optionally repeats weekly until end of that month.
   */
  async createTeacherSchedule(
    teacherId: number,
    data: {
      schedule_date: string;
      start_time: string;
      notes?: string;
      repeat_for_month?: boolean;
    },
  ) {
    const slotDef = getTimeSlotByStart(data.start_time);
    const dow = getWorkingDayOfWeek(data.schedule_date);

    const teacherProfile = await this.teacherProfileRepo.findOne({
      where: { user_id: teacherId },
    });
    if (!teacherProfile) {
      throw new BadRequestException('Teacher profile not found');
    }

    const datesToCreate: string[] = [data.schedule_date];
    if (data.repeat_for_month) {
      const { lastDay } = getMonthBounds(data.schedule_date);
      const end = parseLocalDate(lastDay);
      const cursor = parseLocalDate(data.schedule_date);
      cursor.setDate(cursor.getDate() + 7);
      while (cursor <= end) {
        datesToCreate.push(formatLocalDate(cursor));
        cursor.setDate(cursor.getDate() + 7);
      }
    }

    const created: TeacherSchedule[] = [];
    for (const dateStr of datesToCreate) {
      const existing = await this.scheduleRepo.findOne({
        where: {
          teacher_id: teacherId,
          schedule_date: dateStr,
          start_time: slotDef.start_time,
        },
      });
      if (existing) continue;

      const entity = this.scheduleRepo.create({
        teacher_id: teacherId,
        schedule_date: dateStr,
        day_of_week: dow,
        start_time: slotDef.start_time,
        end_time: slotDef.end_time,
        max_capacity: teacherProfile.max_students_per_slot || MAX_STUDENTS_PER_SLOT,
        notes: data.notes?.trim() || null,
      });
      created.push(await this.scheduleRepo.save(entity));
    }

    if (created.length === 0) {
      throw new BadRequestException('Schedule slot already exists for that date and time');
    }

    return {
      created_count: created.length,
      schedules: created,
    };
  }

  async deleteTeacherSchedule(scheduleId: number, requesterId: number, role: UserRole) {
    const sched = await this.scheduleRepo.findOne({
      where: { id: scheduleId },
      relations: ['bookings'],
    });
    if (!sched) {
      throw new NotFoundException(`Schedule #${scheduleId} not found`);
    }
    if (role !== UserRole.ADMIN && sched.teacher_id !== requesterId) {
      throw new ForbiddenException('You can only delete your own teaching schedule');
    }
    const activeBookings = (sched.bookings || []).filter(
      (b) => b.attendance_status === AttendanceStatus.BOOKED || b.attendance_status === AttendanceStatus.ATTENDED,
    );
    if (activeBookings.length > 0 && role !== UserRole.ADMIN) {
      throw new BadRequestException(
        'Cannot delete a schedule slot that already has enrolled students.',
      );
    }
    await this.scheduleRepo.remove(sched);
    return { message: 'Schedule slot deleted' };
  }

  async getTeacherSchedules(teacherId: number, startDate?: string, endDate?: string) {
    const where: any = { teacher_id: teacherId };
    if (startDate && endDate) {
      where.schedule_date = Between(startDate, endDate);
    } else if (startDate) {
      where.schedule_date = MoreThanOrEqual(startDate);
    }

    const schedules = await this.scheduleRepo.find({
      where,
      relations: [
        'bookings',
        'bookings.student',
        'bookings.student.studentProfile',
        'bookings.student.studentProfile.school',
      ],
      order: { schedule_date: 'ASC', start_time: 'ASC' },
    });

    return schedules.map((s) => {
      const active = (s.bookings || []).filter(
        (b) =>
          b.attendance_status === AttendanceStatus.BOOKED ||
          b.attendance_status === AttendanceStatus.ATTENDED,
      );
      return {
        id: s.id,
        teacher_id: s.teacher_id,
        schedule_date: s.schedule_date,
        day_of_week: s.day_of_week,
        start_time: s.start_time,
        end_time: s.end_time,
        max_capacity: s.max_capacity,
        booked_count: active.length,
        status: active.length >= s.max_capacity ? 'FULL' : 'AVAILABLE',
        notes: s.notes,
        students: active.map((b) => ({
          booking_id: b.id,
          student_id: b.student_id,
          student_name: b.student?.name,
          student_email: b.student?.email,
          stage: b.student?.studentProfile?.stage,
          grade: b.student?.studentProfile?.grade,
          curriculum: b.student?.studentProfile?.curriculum,
          school_name: b.student?.studentProfile?.school?.name || '-',
          school_tier: b.student?.studentProfile?.school?.tier || null,
          subject: b.subject,
          class_type: b.class_type,
          attendance_status: b.attendance_status,
          attended_at: b.attended_at,
        })),
      };
    });
  }

  /**
   * Activate/Pay monthly tuition (8 sessions valid until end of that month).
   * Optionally generates Regular Schedule bookings (2 sessions/week) automatically.
   */
  async payMonthlySubscription(
    studentId: number,
    monthYear?: string,
    startDateInput?: string,
    autoGenerateRegular = true,
  ) {
    const studentProfile = await this.studentProfileRepo.findOne({
      where: { user_id: studentId },
    });
    if (!studentProfile) {
      throw new NotFoundException('Student profile not found');
    }

    const baseDate = startDateInput || (monthYear ? `${monthYear}-01` : todayLocalStr());
    const bounds = getMonthBounds(baseDate);
    const effectiveStart =
      startDateInput && startDateInput.startsWith(bounds.monthYear)
        ? startDateInput
        : studentProfile.start_date && studentProfile.start_date.startsWith(bounds.monthYear)
          ? studentProfile.start_date
          : bounds.firstDay;

    let sub = await this.subscriptionRepo.findOne({
      where: { student_id: studentId, month_year: bounds.monthYear },
    });

    if (!sub) {
      sub = this.subscriptionRepo.create({
        student_id: studentId,
        month_year: bounds.monthYear,
        start_date: effectiveStart,
        expires_at: bounds.lastDay,
        total_quota: MONTHLY_SESSION_QUOTA,
        used_quota: 0,
        payment_status: PaymentStatus.PAID,
        paid_at: new Date(),
      });
    } else {
      sub.payment_status = PaymentStatus.PAID;
      sub.paid_at = sub.paid_at || new Date();
      sub.total_quota = MONTHLY_SESSION_QUOTA;
    }

    sub = await this.subscriptionRepo.save(sub);

    let generatedRegular = 0;
    if (autoGenerateRegular && studentProfile.regular_schedules?.length) {
      generatedRegular = await this.generateRegularBookingsForMonth(studentId, sub);
    }

    return {
      subscription: this.enrichSubscription(sub),
      generated_regular_bookings: generatedRegular,
    };
  }

  async updateStudentRegularSchedule(
    studentId: number,
    regularSchedules: RegularScheduleSlot[],
    startDate?: string,
  ) {
    const profile = await this.studentProfileRepo.findOne({
      where: { user_id: studentId },
    });
    if (!profile) {
      throw new NotFoundException('Student profile not found');
    }

    if (regularSchedules.length > REGULAR_SESSIONS_PER_WEEK) {
      throw new BadRequestException(
        `Regular schedule allows at most ${REGULAR_SESSIONS_PER_WEEK} sessions per week.`,
      );
    }

    // Validate each regular slot
    const seen = new Set<string>();
    for (const slot of regularSchedules) {
      if (slot.day_of_week < 1 || slot.day_of_week > 5) {
        throw new BadRequestException('Regular schedule must be Monday (1) to Friday (5).');
      }
      getTimeSlotByStart(slot.start_time);
      if (!profile.subjects.includes(slot.subject)) {
        throw new BadRequestException(
          `Subject "${slot.subject}" is not in your enrolled subjects (${profile.subjects.join(', ')}).`,
        );
      }
      const key = `${slot.day_of_week}-${slot.start_time}`;
      if (seen.has(key)) {
        throw new BadRequestException('Duplicate day and time in regular schedule.');
      }
      seen.add(key);
    }

    profile.regular_schedules = regularSchedules;
    if (startDate) {
      profile.start_date = startDate;
    }
    await this.studentProfileRepo.save(profile);

    // If student already has an active PAID subscription for the target month, generate regular bookings
    const refDate = startDate || profile.start_date || todayLocalStr();
    const { monthYear } = getMonthBounds(refDate);
    const activeSub = await this.subscriptionRepo.findOne({
      where: {
        student_id: studentId,
        month_year: monthYear,
        payment_status: PaymentStatus.PAID,
      },
    });

    let generated = 0;
    if (activeSub) {
      generated = await this.generateRegularBookingsForMonth(studentId, activeSub);
    }

    return {
      regular_schedules: profile.regular_schedules,
      generated_regular_bookings: generated,
    };
  }

  /**
   * Generates up to 8 REGULAR bookings (2/week) for a paid monthly subscription
   * starting from subscription.start_date until subscription.expires_at.
   */
  async generateRegularBookingsForMonth(
    studentId: number,
    subscription: MonthlySubscription,
  ): Promise<number> {
    const profile = await this.studentProfileRepo.findOne({
      where: { user_id: studentId },
    });
    if (!profile || !profile.regular_schedules || profile.regular_schedules.length === 0) {
      return 0;
    }

    const existingMonthBookings = await this.bookingRepo.find({
      where: {
        student_id: studentId,
        subscription_id: subscription.id,
      },
      relations: ['teacherSchedule'],
    });

    const activeRegularCount = existingMonthBookings.filter(
      (b) =>
        b.class_type === ClassType.REGULAR &&
        (b.attendance_status === AttendanceStatus.BOOKED ||
          b.attendance_status === AttendanceStatus.ATTENDED),
    ).length;

    const occupiedDateTime = new Set<string>(
      existingMonthBookings
        .filter(
          (b) =>
            b.attendance_status === AttendanceStatus.BOOKED ||
            b.attendance_status === AttendanceStatus.ATTENDED,
        )
        .map((b) => `${b.teacherSchedule?.schedule_date}-${b.teacherSchedule?.start_time}`),
    );

    const start = parseLocalDate(subscription.start_date);
    const end = parseLocalDate(subscription.expires_at);
    let createdCount = 0;

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      if (activeRegularCount + createdCount >= MONTHLY_SESSION_QUOTA) break;

      const dow = d.getDay(); // 0=Sun..6=Sat
      if (dow === 0 || dow === 6) continue;

      const dateStr = formatLocalDate(d);
      const matchingPrefs = profile.regular_schedules.filter((r) => r.day_of_week === dow);

      for (const pref of matchingPrefs) {
        if (activeRegularCount + createdCount >= MONTHLY_SESSION_QUOTA) break;

        const dtKey = `${dateStr}-${pref.start_time}`;
        if (occupiedDateTime.has(dtKey)) continue;

        const candidateSchedules = await this.scheduleRepo.find({
          where: {
            schedule_date: dateStr,
            start_time: pref.start_time,
            ...(pref.teacher_id ? { teacher_id: pref.teacher_id } : {}),
          },
          relations: [
            'teacher',
            'teacher.teacherProfile',
            'bookings',
            'bookings.student',
            'bookings.student.studentProfile',
          ],
        });

        let chosen: TeacherSchedule | null = null;
        for (const sched of candidateSchedules) {
          const ev = evaluateSlotForStudent(
            sched,
            sched.teacher?.teacherProfile,
            sched.bookings || [],
            {
              studentId,
              stage: profile.stage,
              grade: profile.grade,
              curriculum: profile.curriculum,
              subject: pref.subject,
            },
          );
          if (ev.eligible && ev.available) {
            chosen = sched;
            break;
          }
        }

        if (chosen) {
          await this.bookingRepo.save(
            this.bookingRepo.create({
              student_id: studentId,
              teacher_schedule_id: chosen.id,
              subscription_id: subscription.id,
              subject: pref.subject,
              class_type: ClassType.REGULAR,
              attendance_status: AttendanceStatus.BOOKED,
            }),
          );
          occupiedDateTime.add(dtKey);
          createdCount += 1;
        }
      }
    }

    return createdCount;
  }

  /**
   * Student adds an Additional Class (consumes from their 8-session monthly quota when attended).
   */
  async addAdditionalClass(
    studentId: number,
    data: { teacher_schedule_id: number; subject: string; class_type?: ClassType },
  ) {
    const profile = await this.studentProfileRepo.findOne({
      where: { user_id: studentId },
    });
    if (!profile) {
      throw new NotFoundException('Student profile not found');
    }
    if (!profile.subjects.includes(data.subject)) {
      throw new BadRequestException(
        `Subject "${data.subject}" is not in your registered subjects (${profile.subjects.join(', ')}).`,
      );
    }

    const sched = await this.scheduleRepo.findOne({
      where: { id: data.teacher_schedule_id },
      relations: [
        'teacher',
        'teacher.teacherProfile',
        'bookings',
        'bookings.student',
        'bookings.student.studentProfile',
      ],
    });
    if (!sched) {
      throw new NotFoundException('Selected teacher schedule slot not found');
    }

    const { monthYear } = getMonthBounds(sched.schedule_date);
    const sub = await this.subscriptionRepo.findOne({
      where: {
        student_id: studentId,
        month_year: monthYear,
        payment_status: PaymentStatus.PAID,
      },
    });
    if (!sub) {
      throw new BadRequestException(
        `You do not have a PAID monthly tuition package for ${monthYear}. Please pay first to unlock 8 sessions.`,
      );
    }

    const today = todayLocalStr();
    if (today > sub.expires_at) {
      throw new BadRequestException(
        `Your monthly session quota for ${monthYear} has expired at ${sub.expires_at}.`,
      );
    }

    if (sub.used_quota >= sub.total_quota) {
      throw new BadRequestException(
        `Your 8 monthly sessions for ${monthYear} are already fully used (${sub.used_quota}/${sub.total_quota}).`,
      );
    }

    // Check student isn't double booked at same date & start_time
    const studentSameTime = await this.bookingRepo
      .createQueryBuilder('b')
      .innerJoinAndSelect('b.teacherSchedule', 'ts')
      .where('b.student_id = :studentId', { studentId })
      .andWhere('ts.schedule_date = :date', { date: sched.schedule_date })
      .andWhere('ts.start_time = :start', { start: sched.start_time })
      .andWhere('b.attendance_status IN (:...statuses)', {
        statuses: [AttendanceStatus.BOOKED, AttendanceStatus.ATTENDED],
      })
      .getOne();

    if (studentSameTime) {
      throw new BadRequestException(
        `You already have a class booked on ${sched.schedule_date} at ${sched.start_time}.`,
      );
    }

    const evaluation = evaluateSlotForStudent(
      sched,
      sched.teacher?.teacherProfile,
      sched.bookings || [],
      {
        studentId,
        stage: profile.stage,
        grade: profile.grade,
        curriculum: profile.curriculum,
        subject: data.subject,
      },
    );

    if (!evaluation.eligible || !evaluation.available) {
      throw new BadRequestException(
        evaluation.reason || 'This teacher schedule slot is not available for your profile.',
      );
    }

    const booking = this.bookingRepo.create({
      student_id: studentId,
      teacher_schedule_id: sched.id,
      subscription_id: sub.id,
      subject: data.subject,
      class_type: data.class_type || ClassType.ADDITIONAL,
      attendance_status: AttendanceStatus.BOOKED,
    });

    return this.bookingRepo.save(booking);
  }

  /**
   * Student clicks "Attend" — deducts 1 session from the 8 monthly sessions.
   * Rejects if expired past end of month or if 8 sessions already used.
   */
  async attendClass(bookingId: number, requesterId: number, role: UserRole) {
    const booking = await this.bookingRepo.findOne({
      where: { id: bookingId },
      relations: ['teacherSchedule', 'subscription'],
    });
    if (!booking) {
      throw new NotFoundException(`Booking #${bookingId} not found`);
    }
    if (role === UserRole.STUDENT && booking.student_id !== requesterId) {
      throw new ForbiddenException('You can only attend your own booked classes');
    }
    if (
      role === UserRole.TEACHER &&
      booking.teacherSchedule?.teacher_id !== requesterId
    ) {
      throw new ForbiddenException('You can only mark attendance for your own class');
    }
    if (booking.attendance_status === AttendanceStatus.ATTENDED) {
      throw new BadRequestException('Attendance has already been recorded for this session');
    }
    if (booking.attendance_status !== AttendanceStatus.BOOKED) {
      throw new BadRequestException(`Cannot attend a session with status ${booking.attendance_status}`);
    }

    let sub = booking.subscription;
    if (!sub && booking.teacherSchedule) {
      const { monthYear } = getMonthBounds(booking.teacherSchedule.schedule_date);
      sub = await this.subscriptionRepo.findOne({
        where: { student_id: booking.student_id, month_year: monthYear },
      });
    }

    if (!sub || sub.payment_status !== PaymentStatus.PAID) {
      throw new BadRequestException(
        'Monthly tuition payment is required before attending classes.',
      );
    }

    const today = todayLocalStr();
    if (today > sub.expires_at) {
      booking.attendance_status = AttendanceStatus.EXPIRED;
      await this.bookingRepo.save(booking);
      throw new BadRequestException(
        `This monthly quota (${sub.month_year}) expired on ${sub.expires_at}. Unused sessions have been forfeited.`,
      );
    }

    if (sub.used_quota >= sub.total_quota) {
      throw new BadRequestException(
        `All ${sub.total_quota} sessions for ${sub.month_year} have already been used.`,
      );
    }

    booking.attendance_status = AttendanceStatus.ATTENDED;
    booking.attended_at = new Date();
    booking.subscription_id = sub.id;
    sub.used_quota += 1;

    await this.subscriptionRepo.save(sub);
    await this.bookingRepo.save(booking);

    return {
      booking,
      subscription: this.enrichSubscription(sub),
    };
  }

  async cancelBooking(bookingId: number, requesterId: number, role: UserRole) {
    const booking = await this.bookingRepo.findOne({ where: { id: bookingId } });
    if (!booking) {
      throw new NotFoundException(`Booking #${bookingId} not found`);
    }
    if (role === UserRole.STUDENT && booking.student_id !== requesterId) {
      throw new ForbiddenException('You can only cancel your own booking');
    }
    if (booking.attendance_status === AttendanceStatus.ATTENDED) {
      throw new BadRequestException('Cannot cancel a session that has already been attended');
    }
    booking.attendance_status = AttendanceStatus.CANCELLED;
    await this.bookingRepo.save(booking);
    return { message: 'Booking cancelled and teacher slot freed' };
  }

  async getStudentDashboard(studentId: number, monthYear?: string) {
    const user = await this.userRepo.findOne({
      where: { id: studentId },
      relations: ['studentProfile', 'studentProfile.school'],
    });
    if (!user || !user.studentProfile) {
      throw new NotFoundException('Student profile not found');
    }

    const targetMonth = monthYear || getMonthBounds(todayLocalStr()).monthYear;
    const subscriptions = await this.subscriptionRepo.find({
      where: { student_id: studentId },
      order: { month_year: 'DESC' },
    });

    const currentSub =
      subscriptions.find((s) => s.month_year === targetMonth) || null;

    const bookings = await this.bookingRepo.find({
      where: { student_id: studentId },
      relations: ['teacherSchedule', 'teacherSchedule.teacher', 'subscription'],
      order: { created_at: 'DESC' },
    });

    const today = todayLocalStr();
    const formattedBookings = bookings
      .filter((b) => b.attendance_status !== AttendanceStatus.CANCELLED)
      .map((b) => {
        const subExpired = b.subscription ? today > b.subscription.expires_at : false;
        const effectiveStatus =
          b.attendance_status === AttendanceStatus.BOOKED && subExpired
            ? AttendanceStatus.EXPIRED
            : b.attendance_status;
        return {
          id: b.id,
          teacher_schedule_id: b.teacher_schedule_id,
          schedule_date: b.teacherSchedule?.schedule_date,
          day_of_week: b.teacherSchedule?.day_of_week,
          start_time: b.teacherSchedule?.start_time,
          end_time: b.teacherSchedule?.end_time,
          teacher_id: b.teacherSchedule?.teacher_id,
          teacher_name: b.teacherSchedule?.teacher?.name,
          subject: b.subject,
          class_type: b.class_type,
          attendance_status: effectiveStatus,
          attended_at: b.attended_at,
          month_year: b.subscription?.month_year || null,
        };
      })
      .sort((a, b) => {
        const dCmp = (a.schedule_date || '').localeCompare(b.schedule_date || '');
        return dCmp !== 0 ? dCmp : (a.start_time || '').localeCompare(b.start_time || '');
      });

    const { password, ...safeUser } = user;

    return {
      user: safeUser,
      current_month: targetMonth,
      current_subscription: this.enrichSubscription(currentSub),
      subscriptions: subscriptions.map((s) => this.enrichSubscription(s)),
      bookings: formattedBookings,
    };
  }

  async getAllStudentsForAdmin() {
    const students = await this.userRepo.find({
      where: { role: UserRole.STUDENT },
      relations: ['studentProfile', 'studentProfile.school'],
      order: { created_at: 'DESC' },
    });

    const currentMonth = getMonthBounds(todayLocalStr()).monthYear;
    const allSubs = await this.subscriptionRepo.find({
      where: { month_year: currentMonth },
    });
    const subByStudent = new Map<number, MonthlySubscription>();
    for (const s of allSubs) subByStudent.set(s.student_id, s);

    return students.map((u) => {
      const { password, ...safe } = u;
      return {
        ...safe,
        current_subscription: this.enrichSubscription(subByStudent.get(u.id) || null),
      };
    });
  }

  async getAdminOverview() {
    const currentMonth = getMonthBounds(todayLocalStr()).monthYear;
    const [schoolCount, teacherCount, studentCount, paidSubs, attendedCount, scheduleCount] =
      await Promise.all([
        this.schoolRepo.count(),
        this.userRepo.count({ where: { role: UserRole.TEACHER } }),
        this.userRepo.count({ where: { role: UserRole.STUDENT } }),
        this.subscriptionRepo.count({
          where: { month_year: currentMonth, payment_status: PaymentStatus.PAID },
        }),
        this.bookingRepo.count({ where: { attendance_status: AttendanceStatus.ATTENDED } }),
        this.scheduleRepo.count({
          where: { schedule_date: MoreThanOrEqual(todayLocalStr()) },
        }),
      ]);

    return {
      current_month: currentMonth,
      total_schools: schoolCount,
      total_teachers: teacherCount,
      total_students: studentCount,
      active_paid_subscriptions: paidSubs,
      total_attended_sessions: attendedCount,
      upcoming_teacher_slots: scheduleCount,
    };
  }

  /**
   * Teacher applies a week's Mon-Fri schedule pattern to the rest of the month.
   * Enforces minimum 15 slots per week!
   */
  async applyTeacherWeekToMonth(teacherId: number, weekStartStr: string) {
    const start = parseLocalDate(weekStartStr);
    const fri = new Date(start);
    fri.setDate(fri.getDate() + 4);
    const weekEndStr = formatLocalDate(fri);

    const weekSlots = await this.scheduleRepo.find({
      where: {
        teacher_id: teacherId,
        schedule_date: Between(weekStartStr, weekEndStr),
      },
    });

    if (weekSlots.length < MIN_WEEKLY_SLOTS_PER_TEACHER) {
      throw new BadRequestException(
        `Minimal ${MIN_WEEKLY_SLOTS_PER_TEACHER} slot per minggu diperlukan sebelum menerapkan ke 1 bulan (saat ini baru ${weekSlots.length}/${MIN_WEEKLY_SLOTS_PER_TEACHER} slot).`,
      );
    }

    const teacherProfile = await this.teacherProfileRepo.findOne({
      where: { user_id: teacherId },
    });
    const maxCap = teacherProfile?.max_students_per_slot || MAX_STUDENTS_PER_SLOT;

    const { lastDay } = getMonthBounds(weekStartStr);
    const endOfMonth = parseLocalDate(lastDay);

    let createdCount = 0;
    for (const slot of weekSlots) {
      const cursor = parseLocalDate(slot.schedule_date);
      cursor.setDate(cursor.getDate() + 7);
      while (cursor <= endOfMonth) {
        const nextDate = formatLocalDate(cursor);
        const existing = await this.scheduleRepo.findOne({
          where: {
            teacher_id: teacherId,
            schedule_date: nextDate,
            start_time: slot.start_time,
          },
        });
        if (!existing) {
          await this.scheduleRepo.save(
            this.scheduleRepo.create({
              teacher_id: teacherId,
              schedule_date: nextDate,
              day_of_week: slot.day_of_week,
              start_time: slot.start_time,
              end_time: slot.end_time,
              max_capacity: maxCap,
              notes: slot.notes,
            }),
          );
          createdCount += 1;
        }
        cursor.setDate(cursor.getDate() + 7);
      }
    }

    return {
      message: `Applied ${weekSlots.length} weekly slots to the rest of the month (${createdCount} new slots created).`,
      weekly_slots: weekSlots.length,
      created_count: createdCount,
    };
  }

  /**
   * Teacher saves their selected slots for a specific Mon-Fri week.
   * Enforces minimum 15 slots per week!
   */
  async saveTeacherWeekSlots(
    teacherId: number,
    weekStartStr: string,
    slots: { schedule_date: string; start_time: string }[],
  ) {
    const start = parseLocalDate(weekStartStr);
    const fri = new Date(start);
    fri.setDate(fri.getDate() + 4);
    const weekEndStr = formatLocalDate(fri);

    // Deduplicate & validate each requested slot
    const requestedMap = new Map<string, { schedule_date: string; start_time: string; end_time: string; day_of_week: number }>();
    for (const s of slots || []) {
      const dow = getWorkingDayOfWeek(s.schedule_date);
      const slotDef = getTimeSlotByStart(s.start_time);
      if (s.schedule_date < weekStartStr || s.schedule_date > weekEndStr) {
        throw new BadRequestException(
          `Date ${s.schedule_date} is outside the selected Mon–Fri week (${weekStartStr} to ${weekEndStr}).`,
        );
      }
      requestedMap.set(`${s.schedule_date}-${slotDef.start_time}`, {
        schedule_date: s.schedule_date,
        start_time: slotDef.start_time,
        end_time: slotDef.end_time,
        day_of_week: dow,
      });
    }

    const existingWeekSlots = await this.scheduleRepo.find({
      where: {
        teacher_id: teacherId,
        schedule_date: Between(weekStartStr, weekEndStr),
      },
      relations: ['bookings'],
    });

    // Ensure slots with enrolled students are always retained
    const lockedKeys = new Set<string>();
    const existingByKey = new Map<string, TeacherSchedule>();
    for (const ex of existingWeekSlots) {
      const key = `${ex.schedule_date}-${ex.start_time}`;
      existingByKey.set(key, ex);
      const hasActive = (ex.bookings || []).some(
        (b) =>
          b.attendance_status === AttendanceStatus.BOOKED ||
          b.attendance_status === AttendanceStatus.ATTENDED,
      );
      if (hasActive) {
        lockedKeys.add(key);
        if (!requestedMap.has(key)) {
          requestedMap.set(key, {
            schedule_date: ex.schedule_date,
            start_time: ex.start_time,
            end_time: ex.end_time,
            day_of_week: ex.day_of_week,
          });
        }
      }
    }

    if (requestedMap.size < MIN_WEEKLY_SLOTS_PER_TEACHER) {
      throw new BadRequestException(
        `Minimal ${MIN_WEEKLY_SLOTS_PER_TEACHER} slot wajib dipilih setiap minggu (Anda baru memilih ${requestedMap.size}/${MIN_WEEKLY_SLOTS_PER_TEACHER} slot).`,
      );
    }

    const teacherProfile = await this.teacherProfileRepo.findOne({
      where: { user_id: teacherId },
    });
    const maxCap = teacherProfile?.max_students_per_slot || MAX_STUDENTS_PER_SLOT;

    // Remove unselected unbooked slots
    let removedCount = 0;
    for (const [key, ex] of existingByKey.entries()) {
      if (!requestedMap.has(key) && !lockedKeys.has(key)) {
        await this.scheduleRepo.remove(ex);
        removedCount += 1;
      }
    }

    // Insert newly selected slots
    let addedCount = 0;
    for (const [key, req] of requestedMap.entries()) {
      if (!existingByKey.has(key)) {
        await this.scheduleRepo.save(
          this.scheduleRepo.create({
            teacher_id: teacherId,
            schedule_date: req.schedule_date,
            day_of_week: req.day_of_week,
            start_time: req.start_time,
            end_time: req.end_time,
            max_capacity: maxCap,
          }),
        );
        addedCount += 1;
      }
    }

    return {
      message: `Berhasil menyimpan ${requestedMap.size} slot untuk minggu ${weekStartStr} – ${weekEndStr}.`,
      total_slots: requestedMap.size,
      added_count: addedCount,
      removed_count: removedCount,
    };
  }

  /**
   * Teacher clears all unbooked slots for a specific Mon-Fri week.
   */
  async clearTeacherWeekSlots(teacherId: number, weekStartStr: string) {
    const start = parseLocalDate(weekStartStr);
    const fri = new Date(start);
    fri.setDate(fri.getDate() + 4);
    const weekEndStr = formatLocalDate(fri);

    const existingWeekSlots = await this.scheduleRepo.find({
      where: {
        teacher_id: teacherId,
        schedule_date: Between(weekStartStr, weekEndStr),
      },
      relations: ['bookings'],
    });

    let clearedCount = 0;
    let keptCount = 0;
    for (const ex of existingWeekSlots) {
      const hasActive = (ex.bookings || []).some(
        (b) =>
          b.attendance_status === AttendanceStatus.BOOKED ||
          b.attendance_status === AttendanceStatus.ATTENDED,
      );
      if (hasActive) {
        keptCount += 1;
      } else {
        await this.scheduleRepo.remove(ex);
        clearedCount += 1;
      }
    }

    return {
      message:
        keptCount > 0
          ? `${clearedCount} slot kosong dihapus (${keptCount} slot yang sudah ada murid tetap dipertahankan).`
          : `Berhasil menghapus ${clearedCount} slot untuk minggu ini.`,
      cleared_count: clearedCount,
      kept_count: keptCount,
    };
  }

  async updateStudentStatus(studentId: number, isActive: boolean) {
    const user = await this.userRepo.findOne({
      where: { id: studentId, role: UserRole.STUDENT },
    });
    if (!user) {
      throw new NotFoundException(`Student #${studentId} not found`);
    }
    user.is_active = isActive;
    await this.userRepo.save(user);
    const { password, ...safe } = user;
    return safe;
  }

  async deleteStudent(studentId: number) {
    const user = await this.userRepo.findOne({
      where: { id: studentId, role: UserRole.STUDENT },
    });
    if (!user) {
      throw new NotFoundException(`Student #${studentId} not found`);
    }
    await this.userRepo.remove(user);
    return { message: `Student "${user.name}" has been deleted` };
  }
}
