import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { TeacherProfile } from '../entities/teacher-profile.entity';
import {
  MAX_STUDENTS_PER_SLOT,
  STAGE_GRADES,
  Stage,
  validateTeacherQualifications,
} from '../common/constants';

@Injectable()
export class TeachersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(TeacherProfile)
    private readonly teacherProfileRepo: Repository<TeacherProfile>,
  ) {}

  async findAll() {
    const teachers = await this.userRepo.find({
      where: { role: UserRole.TEACHER },
      relations: ['teacherProfile'],
      order: { id: 'ASC' },
    });
    return teachers.map((t) => {
      const { password, ...safe } = t;
      return safe;
    });
  }

  async createTeacher(data: {
    name: string;
    email: string;
    password: string;
    stage: Stage;
    grades?: number[];
    curriculums: string[];
    subjects: string[];
  }) {
    validateTeacherQualifications(
      data.stage,
      data.curriculums,
      data.subjects,
    );

    const existing = await this.userRepo.findOne({ where: { email: data.email } });
    if (existing) {
      throw new ConflictException(`Email "${data.email}" is already in use`);
    }

    const hashedPassword = await bcrypt.hash(data.password, 10);
    const user = await this.userRepo.save(
      this.userRepo.create({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        password: hashedPassword,
        role: UserRole.TEACHER,
        is_active: true,
      }),
    );

    const profile = await this.teacherProfileRepo.save(
      this.teacherProfileRepo.create({
        user_id: user.id,
        stage: data.stage,
        grades: STAGE_GRADES[data.stage],
        curriculums: Array.from(new Set(data.curriculums)),
        subjects: Array.from(new Set(data.subjects)),
        max_students_per_slot: MAX_STUDENTS_PER_SLOT,
      }),
    );

    const { password, ...safe } = user;
    return { ...safe, teacherProfile: profile };
  }

  async updateQualifications(
    userId: number,
    data: {
      name?: string;
      stage: Stage;
      grades?: number[];
      curriculums: string[];
      subjects: string[];
      is_active?: boolean;
    },
  ) {
    validateTeacherQualifications(
      data.stage,
      data.curriculums,
      data.subjects,
    );

    const user = await this.userRepo.findOne({
      where: { id: userId, role: UserRole.TEACHER },
      relations: ['teacherProfile'],
    });
    if (!user) {
      throw new NotFoundException(`Teacher #${userId} not found`);
    }

    if (data.name !== undefined) user.name = data.name.trim();
    if (data.is_active !== undefined) user.is_active = data.is_active;
    await this.userRepo.save(user);

    let profile = user.teacherProfile;
    if (!profile) {
      profile = this.teacherProfileRepo.create({
        user_id: user.id,
        max_students_per_slot: MAX_STUDENTS_PER_SLOT,
      });
    }

    profile.stage = data.stage;
    profile.grades = STAGE_GRADES[data.stage];
    profile.curriculums = Array.from(new Set(data.curriculums));
    profile.subjects = Array.from(new Set(data.subjects));

    await this.teacherProfileRepo.save(profile);

    const { password, ...safe } = user;
    return { ...safe, teacherProfile: profile };
  }

  async updateStatus(id: number, isActive: boolean) {
    const user = await this.userRepo.findOne({
      where: { id, role: UserRole.TEACHER },
    });
    if (!user) {
      throw new NotFoundException(`Teacher #${id} not found`);
    }
    user.is_active = isActive;
    await this.userRepo.save(user);
    const { password, ...safe } = user;
    return safe;
  }

  async remove(id: number) {
    const user = await this.userRepo.findOne({
      where: { id, role: UserRole.TEACHER },
    });
    if (!user) {
      throw new NotFoundException(`Teacher #${id} not found`);
    }
    await this.userRepo.remove(user);
    return { message: `Teacher "${user.name}" has been deleted` };
  }
}
