import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Unique,
} from 'typeorm';
import { User } from './user.entity';
import { ClassBooking } from './class-booking.entity';
import { MAX_STUDENTS_PER_SLOT } from '../common/constants';

@Entity('teacher_schedules')
@Unique(['teacher_id', 'schedule_date', 'start_time'])
export class TeacherSchedule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'teacher_id' })
  teacher_id: number;

  @Column({ name: 'schedule_date', type: 'date' })
  schedule_date: string; // YYYY-MM-DD

  @Column({ name: 'day_of_week', type: 'int' })
  day_of_week: number; // 1=Mon .. 6=Sat

  @Column({ name: 'start_time', type: 'varchar', length: 5 })
  start_time: string; // '12:00' | '13:30' | '15:00' | '16:30'

  @Column({ name: 'end_time', type: 'varchar', length: 5 })
  end_time: string; // '13:30' | '15:00' | '16:30' | '18:00'

  @Column({ name: 'max_capacity', type: 'int', default: MAX_STUDENTS_PER_SLOT })
  max_capacity: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'teacher_id' })
  teacher: User;

  @OneToMany(() => ClassBooking, (booking) => booking.teacherSchedule)
  bookings: ClassBooking[];
}
