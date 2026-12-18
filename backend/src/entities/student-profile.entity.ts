import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { School } from './school.entity';
import { Stage } from '../common/constants';

export interface RegularScheduleSlot {
  day_of_week: number; // 1 (Mon) .. 6 (Sat)
  start_time: string;  // '12:00' | '13:30' | '15:00' | '16:30'
  subject: string;
  teacher_id?: number;
}

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', unique: true })
  user_id: number;

  @Column({ name: 'school_id', nullable: true })
  school_id: number | null;

  @Column({
    type: 'enum',
    enum: Stage,
  })
  stage: Stage;

  @Column({ type: 'int' })
  grade: number;

  @Column({ type: 'varchar', length: 60 })
  curriculum: string;

  // Students can select more than 2 subjects
  @Column({ type: 'simple-json' })
  subjects: string[];

  @Column({ name: 'start_date', type: 'date' })
  start_date: string;

  @Column({ name: 'regular_schedules', type: 'simple-json', nullable: true })
  regular_schedules: RegularScheduleSlot[] | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;

  @OneToOne(() => User, (user) => user.studentProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => School, { nullable: true, eager: true })
  @JoinColumn({ name: 'school_id' })
  school: School | null;
}
