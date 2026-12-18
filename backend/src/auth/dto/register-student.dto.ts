import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class RegularScheduleInputDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  day_of_week: number; // 1=Mon .. 5=Fri

  @IsString()
  @IsNotEmpty()
  start_time: string; // '12:00' | '13:30' | '15:00' | '16:30'

  @IsString()
  @IsNotEmpty()
  subject: string;

  @Type(() => Number)
  @IsInt()
  @IsOptional()
  teacher_id?: number;
}

export class RegisterStudentDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @Type(() => Number)
  @IsInt()
  school_id: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  grade: number;

  @IsString()
  @IsNotEmpty()
  curriculum: string;

  @IsArray()
  @IsString({ each: true })
  subjects: string[]; // Can select more than 2!

  @IsString()
  @IsNotEmpty()
  start_date: string; // YYYY-MM-DD

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RegularScheduleInputDto)
  @IsOptional()
  regular_schedules?: RegularScheduleInputDto[];

  @IsBoolean()
  @IsOptional()
  pay_now?: boolean;
}
