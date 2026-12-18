import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../entities/user.entity';
import { StudentProfile } from '../entities/student-profile.entity';
import { School } from '../entities/school.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterStudentDto } from './dto/register-student.dto';
import { TuitionService } from '../tuition/tuition.service';
import {
  REGULAR_SESSIONS_PER_WEEK,
  SUBJECTS,
  SubjectType,
  getStageFromGrade,
  getTimeSlotByStart,
} from '../common/constants';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(StudentProfile)
    private readonly studentProfileRepo: Repository<StudentProfile>,
    @InjectRepository(School)
    private readonly schoolRepo: Repository<School>,
    private readonly jwtService: JwtService,
    private readonly tuitionService: TuitionService,
  ) {}

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({
      where: { email, is_active: true },
      relations: ['teacherProfile', 'studentProfile', 'studentProfile.school'],
    });

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(loginDto.password, user.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const { password, ...safeUser } = user;
    return {
      access_token: token,
      user: safeUser,
    };
  }

  async registerStudent(dto: RegisterStudentDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException(`Email "${email}" is already registered`);
    }

    const school = await this.schoolRepo.findOne({ where: { id: dto.school_id } });
    if (!school) {
      throw new BadRequestException('Selected school not found');
    }

    const uniqueSubjects = Array.from(new Set(dto.subjects || []));
    if (uniqueSubjects.length === 0) {
      throw new BadRequestException('Please select at least 1 subject');
    }
    for (const s of uniqueSubjects) {
      if (!SUBJECTS.includes(s as SubjectType)) {
        throw new BadRequestException(`Invalid subject "${s}"`);
      }
    }

    const stage = getStageFromGrade(dto.grade);

    const regSchedules = dto.regular_schedules || [];
    if (regSchedules.length > REGULAR_SESSIONS_PER_WEEK) {
      throw new BadRequestException(
        `Regular schedule allows at most ${REGULAR_SESSIONS_PER_WEEK} sessions per week`,
      );
    }
    for (const rs of regSchedules) {
      getTimeSlotByStart(rs.start_time);
      if (!uniqueSubjects.includes(rs.subject)) {
        throw new BadRequestException(
          `Regular schedule subject "${rs.subject}" must be one of your selected subjects`,
        );
      }
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);
    const user = await this.userRepo.save(
      this.userRepo.create({
        name: dto.name.trim(),
        email,
        password: hashedPassword,
        role: UserRole.STUDENT,
        is_active: true,
      }),
    );

    const studentProfile = await this.studentProfileRepo.save(
      this.studentProfileRepo.create({
        user_id: user.id,
        school_id: school.id,
        stage,
        grade: dto.grade,
        curriculum: dto.curriculum.trim(),
        subjects: uniqueSubjects,
        start_date: dto.start_date,
        regular_schedules: regSchedules.length > 0 ? regSchedules : null,
      }),
    );

    let generatedRegular = 0;
    if (dto.pay_now !== false) {
      const payRes = await this.tuitionService.payMonthlySubscription(
        user.id,
        undefined,
        dto.start_date,
        true,
      );
      generatedRegular = payRes.generated_regular_bookings;
    }

    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    const { password, ...safeUser } = user;
    return {
      access_token: token,
      user: {
        ...safeUser,
        studentProfile: {
          ...studentProfile,
          school,
        },
      },
      generated_regular_bookings: generatedRegular,
    };
  }

  async getProfile(userId: number) {
    const user = await this.userRepo.findOne({
      where: { id: userId, is_active: true },
      relations: ['teacherProfile', 'studentProfile', 'studentProfile.school'],
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    const { password, ...safeUser } = user;
    return safeUser;
  }
}
