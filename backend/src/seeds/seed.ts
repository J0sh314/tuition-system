import { DataSource } from 'typeorm';
import * as mysql from 'mysql2/promise';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { School, SchoolTier } from '../entities/school.entity';
import { User, UserRole } from '../entities/user.entity';
import { TeacherProfile } from '../entities/teacher-profile.entity';
import { StudentProfile } from '../entities/student-profile.entity';
import { MonthlySubscription } from '../entities/monthly-subscription.entity';
import { TeacherSchedule } from '../entities/teacher-schedule.entity';
import { ClassBooking } from '../entities/class-booking.entity';
import {
  Stage,
  TIME_SLOTS,
  MAX_STUDENTS_PER_SLOT,
  formatLocalDate,
} from '../common/constants';

dotenv.config();

const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = parseInt(process.env.DB_PORT || '3306', 10);
const dbUser = process.env.DB_USERNAME || 'root';
const dbPassword = process.env.DB_PASSWORD || 'password';
const dbName = process.env.DB_DATABASE || 'tuition_system';

const AppDataSource = new DataSource({
  type: 'mysql',
  host: dbHost,
  port: dbPort,
  username: dbUser,
  password: dbPassword,
  database: dbName,
  extra: {
    allowPublicKeyRetrieval: true,
  },
  entities: [
    School,
    User,
    TeacherProfile,
    StudentProfile,
    MonthlySubscription,
    TeacherSchedule,
    ClassBooking,
  ],
  synchronize: true,
});

async function seed() {
  try {
    // Auto-create database if not exists
    const connection = await mysql.createConnection({
      host: dbHost,
      port: dbPort,
      user: dbUser,
      password: dbPassword,
      allowPublicKeyRetrieval: true,
    } as any);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\`;`);
    await connection.end();

    await AppDataSource.initialize();
    console.log(`Database "${dbName}" connected`);

    const schoolRepo = AppDataSource.getRepository(School);
    const userRepo = AppDataSource.getRepository(User);
    const teacherProfileRepo = AppDataSource.getRepository(TeacherProfile);
    const scheduleRepo = AppDataSource.getRepository(TeacherSchedule);

    // 1. Seed Schools with Tiers
    const schoolsData = [
      {
        name: 'Penabur 1',
        tier: SchoolTier.TIER_1,
        description: 'Tingkat kesulitan akademik tinggi (Tier 1)',
      },
      {
        name: 'Penabur 4',
        tier: SchoolTier.TIER_2,
        description: 'Tingkat kesulitan akademik lebih ringan (Tier 2)',
      },
      {
        name: 'St. Laurensia',
        tier: SchoolTier.TIER_1,
        description: 'Sekolah unggulan standar tinggi (Tier 1)',
      },
      {
        name: 'Bina Bangsa School',
        tier: SchoolTier.TIER_1,
        description: 'Kurikulum internasional Cambridge/IB (Tier 1)',
      },
      {
        name: 'Santa Ursula',
        tier: SchoolTier.TIER_2,
        description: 'Standar Nasional Plus (Tier 2)',
      },
      {
        name: 'SMA Negeri 1',
        tier: SchoolTier.TIER_2,
        description: 'Sekolah Negeri Kurikulum Nasional (Tier 2)',
      },
    ];

    for (const s of schoolsData) {
      const existing = await schoolRepo.findOne({ where: { name: s.name } });
      if (!existing) {
        await schoolRepo.save(schoolRepo.create(s));
        console.log(`Created school: ${s.name} (${s.tier})`);
      }
    }

    // 2. Seed 1 Admin Account
    const adminEmail = 'admin@tuition.com';
    let admin = await userRepo.findOne({ where: { email: adminEmail } });
    if (!admin) {
      const adminPassword = await bcrypt.hash('admin123', 10);
      admin = await userRepo.save(
        userRepo.create({
          name: 'Tuition Admin',
          email: adminEmail,
          password: adminPassword,
          role: UserRole.ADMIN,
          is_active: true,
        }),
      );
      console.log(`Created Admin: ${adminEmail} / admin123`);
    }

    // 3. Seed 4 Teacher Accounts (1 for each subject: Math, Physics, Bio, Chem)
    // Each respects: max 3 grades in 1 stage, max 2 curriculums, max 2 subjects, max 5 students/slot
    const teacherPassword = await bcrypt.hash('teacher123', 10);
    const teachersData = [
      {
        name: 'Mr. Andi (Math Teacher)',
        email: 'math.teacher@tuition.com',
        stage: Stage.SMA,
        grades: [10, 11, 12],
        curriculums: ['Nasional', 'Cambridge'],
        subjects: ['Math'],
      },
      {
        name: 'Ms. Bella (Physics Teacher)',
        email: 'physics.teacher@tuition.com',
        stage: Stage.SMA,
        grades: [10, 11, 12],
        curriculums: ['Nasional', 'Cambridge'],
        subjects: ['Physics'],
      },
      {
        name: 'Mr. Charles (Bio Teacher)',
        email: 'bio.teacher@tuition.com',
        stage: Stage.SMA,
        grades: [10, 11, 12],
        curriculums: ['Nasional', 'Cambridge'],
        subjects: ['Bio'],
      },
      {
        name: 'Ms. Diana (Chem Teacher)',
        email: 'chem.teacher@tuition.com',
        stage: Stage.SMA,
        grades: [10, 11, 12],
        curriculums: ['Nasional', 'Cambridge'],
        subjects: ['Chem'],
      },
    ];

    const createdTeachers: User[] = [];
    for (const t of teachersData) {
      let user = await userRepo.findOne({ where: { email: t.email } });
      if (!user) {
        user = await userRepo.save(
          userRepo.create({
            name: t.name,
            email: t.email,
            password: teacherPassword,
            role: UserRole.TEACHER,
            is_active: true,
          }),
        );
        await teacherProfileRepo.save(
          teacherProfileRepo.create({
            user_id: user.id,
            stage: t.stage,
            grades: t.grades,
            curriculums: t.curriculums,
            subjects: t.subjects,
            max_students_per_slot: MAX_STUDENTS_PER_SLOT,
          }),
        );
        console.log(`Created Teacher: ${t.email} / teacher123 (${t.subjects.join(', ')})`);
      }
      createdTeachers.push(user);
    }

    // 4. Do NOT pre-seed teacher schedule slots.
    // Teachers start with empty schedules and set their own slots (min 15 slots/week, Mon-Fri 12:00-18:00).
    console.log(
      'Seed completed! Teachers start with empty slots (min 15 slots/week, Mon-Fri 12:00-18:00). Students register via /register.',
    );
    await AppDataSource.destroy();
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  }
}

seed();
