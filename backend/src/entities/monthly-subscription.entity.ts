import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { User } from './user.entity';
import { MONTHLY_SESSION_QUOTA } from '../common/constants';

export enum PaymentStatus {
  PAID = 'PAID',
  UNPAID = 'UNPAID',
}

@Entity('monthly_subscriptions')
@Unique(['student_id', 'month_year'])
export class MonthlySubscription {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'student_id' })
  student_id: number;

  @Column({ name: 'month_year', type: 'varchar', length: 7 })
  month_year: string; // YYYY-MM

  @Column({ name: 'start_date', type: 'date' })
  start_date: string;

  @Column({ name: 'expires_at', type: 'date' })
  expires_at: string;

  @Column({ name: 'total_quota', type: 'int', default: MONTHLY_SESSION_QUOTA })
  total_quota: number;

  @Column({ name: 'used_quota', type: 'int', default: 0 })
  used_quota: number;

  @Column({
    name: 'payment_status',
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.UNPAID,
  })
  payment_status: PaymentStatus;

  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paid_at: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  created_at: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updated_at: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: User;
}
