import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { TeacherSchedule } from './teacher-schedule.entity';
import { MonthlySubscription } from './monthly-subscription.entity';

export enum ClassType {
  REGULAR = 'REGULAR',
  ADDITIONAL = 'ADDITIONAL',
}

export enum AttendanceStatus {
  BOOKED = 'BOOKED',
  ATTENDED = 'ATTENDED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

@Entity('class_bookings')
export class ClassBooking {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'student_id' })
  student_id: number;

  @Column({ name: 'teacher_schedule_id' })
  teacher_schedule_id: number;

  @Column({ name: 'subscription_id', nullable: true })
  subscription_id: number | null;

  @Column({ type: 'varchar', length: 30 })
  subject: string;

  @Column({
    name: 'class_type',
    type: 'enum',
    enum: ClassType,
    default: ClassType.REGULAR,
  })
  class_type: ClassType;

  @Column({
    name: 'attendance_status',
    type: 'enum',
    enum: AttendanceStatus,
    default: AttendanceStatus.BOOKED,
  })
  attendance_status: AttendanceStatus;

  @Column({ name: 'attended_at', type: 'datetime', nullable: true })
  attended_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: User;

  @ManyToOne(() => TeacherSchedule, (ts) => ts.bookings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teacher_schedule_id' })
  teacherSchedule: TeacherSchedule;

  @ManyToOne(() => MonthlySubscription, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'subscription_id' })
  subscription: MonthlySubscription | null;
}
