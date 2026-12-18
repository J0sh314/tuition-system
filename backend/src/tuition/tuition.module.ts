import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../entities/user.entity';
import { StudentProfile } from '../entities/student-profile.entity';
import { TeacherProfile } from '../entities/teacher-profile.entity';
import { MonthlySubscription } from '../entities/monthly-subscription.entity';
import { TeacherSchedule } from '../entities/teacher-schedule.entity';
import { ClassBooking } from '../entities/class-booking.entity';
import { School } from '../entities/school.entity';
import { TuitionService } from './tuition.service';
import { TuitionController } from './tuition.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      StudentProfile,
      TeacherProfile,
      MonthlySubscription,
      TeacherSchedule,
      ClassBooking,
      School,
    ]),
  ],
  controllers: [TuitionController],
  providers: [TuitionService],
  exports: [TuitionService],
})
export class TuitionModule {}
