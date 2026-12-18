import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Stage, MAX_STUDENTS_PER_SLOT } from '../common/constants';

@Entity('teacher_profiles')
export class TeacherProfile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'user_id', unique: true })
  user_id: number;

  @Column({
    type: 'enum',
    enum: Stage,
    default: Stage.SMA,
  })
  stage: Stage;

  @Column({ type: 'simple-json' })
  grades: number[];

  @Column({ type: 'simple-json' })
  curriculums: string[];

  @Column({ type: 'simple-json' })
  subjects: string[];

  @Column({ name: 'max_students_per_slot', type: 'int', default: MAX_STUDENTS_PER_SLOT })
  max_students_per_slot: number;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;

  @OneToOne(() => User, (user) => user.teacherProfile, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;
}
