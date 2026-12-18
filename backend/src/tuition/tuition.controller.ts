import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { TuitionService } from './tuition.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import { ClassType } from '../entities/class-booking.entity';
import { RegularScheduleSlot } from '../entities/student-profile.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { StudentProfile } from '../entities/student-profile.entity';
import { getStageFromGrade } from '../common/constants';

@Controller('tuition')
export class TuitionController {
  constructor(
    private readonly tuitionService: TuitionService,
    @InjectRepository(StudentProfile)
    private readonly studentProfileRepo: Repository<StudentProfile>,
  ) {}

  // Public endpoint for Student Registration page to preview available regular schedule slots
  @Get('public/regular-options')
  async getPublicRegularOptions(
    @Query('grade') grade: string,
    @Query('curriculum') curriculum: string,
    @Query('subject') subject: string,
    @Query('start_date') startDate?: string,
  ) {
    return this.tuitionService.findPublicRegularSlotOptions({
      grade: Number(grade),
      curriculum,
      subject,
      startDate,
    });
  }

  // Authenticated Student: Check available upcoming teacher slots for Add Class
  @Get('schedules/available')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  async getAvailableSlots(
    @CurrentUser() user: { id: number; role: UserRole },
    @Query('subject') subject: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
    @Query('grade') grade?: string,
    @Query('curriculum') curriculum?: string,
  ) {
    if (user.role === UserRole.STUDENT) {
      const sp = await this.studentProfileRepo.findOne({ where: { user_id: user.id } });
      return this.tuitionService.findAvailableSlots({
        studentId: user.id,
        stage: sp.stage,
        grade: sp.grade,
        curriculum: sp.curriculum,
        subject,
        startDate,
        endDate,
      });
    }
    const g = Number(grade);
    return this.tuitionService.findAvailableSlots({
      stage: getStageFromGrade(g),
      grade: g,
      curriculum,
      subject,
      startDate,
      endDate,
    });
  }

  // Teacher personal schedule
  @Get('schedules/my')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  getMyTeacherSchedules(
    @CurrentUser('id') teacherId: number,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.tuitionService.getTeacherSchedules(teacherId, startDate, endDate);
  }

  // Admin: inspect any teacher's schedule
  @Get('schedules/teacher/:teacherId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getTeacherSchedulesByAdmin(
    @Param('teacherId', ParseIntPipe) teacherId: number,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    return this.tuitionService.getTeacherSchedules(teacherId, startDate, endDate);
  }

  @Post('schedules')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  createSchedule(
    @CurrentUser() user: { id: number; role: UserRole },
    @Body()
    body: {
      teacher_id?: number;
      schedule_date: string;
      start_time: string;
      notes?: string;
      repeat_for_month?: boolean;
    },
  ) {
    const teacherId =
      user.role === UserRole.ADMIN && body.teacher_id ? body.teacher_id : user.id;
    return this.tuitionService.createTeacherSchedule(teacherId, body);
  }

  @Post('schedules/apply-week-to-month')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  applyWeekToMonth(
    @CurrentUser('id') teacherId: number,
    @Body() body: { week_start: string },
  ) {
    return this.tuitionService.applyTeacherWeekToMonth(teacherId, body.week_start);
  }

  @Put('schedules/week')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  saveWeekSlots(
    @CurrentUser('id') teacherId: number,
    @Body()
    body: {
      week_start: string;
      slots: { schedule_date: string; start_time: string }[];
    },
  ) {
    return this.tuitionService.saveTeacherWeekSlots(
      teacherId,
      body.week_start,
      body.slots || [],
    );
  }

  @Delete('schedules/week')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  clearWeekSlots(
    @CurrentUser('id') teacherId: number,
    @Query('week_start') weekStart: string,
  ) {
    return this.tuitionService.clearTeacherWeekSlots(teacherId, weekStart);
  }

  @Delete('schedules/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  deleteSchedule(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; role: UserRole },
  ) {
    return this.tuitionService.deleteTeacherSchedule(id, user.id, user.role);
  }

  // Student Dashboard (quota, expiry, bookings)
  @Get('my-dashboard')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  getMyDashboard(
    @CurrentUser('id') studentId: number,
    @Query('month_year') monthYear?: string,
  ) {
    return this.tuitionService.getStudentDashboard(studentId, monthYear);
  }

  // Pay monthly tuition (unlocks 8 sessions for the month)
  @Post('subscriptions/pay')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  paySubscription(
    @CurrentUser() user: { id: number; role: UserRole },
    @Body()
    body: {
      student_id?: number;
      month_year?: string;
      start_date?: string;
    },
  ) {
    const studentId =
      user.role === UserRole.ADMIN && body.student_id ? body.student_id : user.id;
    return this.tuitionService.payMonthlySubscription(
      studentId,
      body.month_year,
      body.start_date,
      true,
    );
  }

  // Update Regular Schedule (2 sessions / week)
  @Put('students/regular-schedule')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  updateRegularSchedule(
    @CurrentUser('id') studentId: number,
    @Body() body: { regular_schedules: RegularScheduleSlot[]; start_date?: string },
  ) {
    return this.tuitionService.updateStudentRegularSchedule(
      studentId,
      body.regular_schedules || [],
      body.start_date,
    );
  }

  // Student Add Class (Additional Class)
  @Post('bookings/add-class')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT)
  addClass(
    @CurrentUser('id') studentId: number,
    @Body() body: { teacher_schedule_id: number; subject: string; class_type?: ClassType },
  ) {
    return this.tuitionService.addAdditionalClass(studentId, {
      teacher_schedule_id: Number(body.teacher_schedule_id),
      subject: body.subject,
      class_type: body.class_type || ClassType.ADDITIONAL,
    });
  }

  // Attend Class (deducts from 8 monthly sessions)
  @Post('bookings/:id/attend')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  attendClass(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; role: UserRole },
  ) {
    return this.tuitionService.attendClass(id, user.id, user.role);
  }

  // Cancel un-attended booking
  @Delete('bookings/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  cancelBooking(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; role: UserRole },
  ) {
    return this.tuitionService.cancelBooking(id, user.id, user.role);
  }

  // Admin overview & student management
  @Get('admin/overview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getAdminOverview() {
    return this.tuitionService.getAdminOverview();
  }

  @Get('admin/students')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  getAllStudents() {
    return this.tuitionService.getAllStudentsForAdmin();
  }

  @Patch('admin/students/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateStudentStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { is_active: boolean },
  ) {
    return this.tuitionService.updateStudentStatus(id, !!body.is_active);
  }

  @Delete('admin/students/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  deleteStudent(@Param('id', ParseIntPipe) id: number) {
    return this.tuitionService.deleteStudent(id);
  }
}
