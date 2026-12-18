import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { School } from './entities/school.entity';
import { User } from './entities/user.entity';
import { TeacherProfile } from './entities/teacher-profile.entity';
import { StudentProfile } from './entities/student-profile.entity';
import { MonthlySubscription } from './entities/monthly-subscription.entity';
import { TeacherSchedule } from './entities/teacher-schedule.entity';
import { ClassBooking } from './entities/class-booking.entity';
import { AuthModule } from './auth/auth.module';
import { SchoolsModule } from './schools/schools.module';
import { TeachersModule } from './teachers/teachers.module';
import { TuitionModule } from './tuition/tuition.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 3306),
        username: configService.get<string>('DB_USERNAME', 'root'),
        password: configService.get<string>('DB_PASSWORD', 'password'),
        database: configService.get<string>('DB_DATABASE', 'tuition_system'),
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
      }),
    }),
    AuthModule,
    SchoolsModule,
    TeachersModule,
    TuitionModule,
  ],
})
export class AppModule {}
