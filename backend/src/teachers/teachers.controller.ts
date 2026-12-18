import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { TeachersService } from './teachers.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UserRole } from '../entities/user.entity';
import { Stage } from '../common/constants';

@Controller('teachers')
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get()
  findAll() {
    return this.teachersService.findAll();
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  create(
    @Body()
    body: {
      name: string;
      email: string;
      password: string;
      stage: Stage;
      curriculums: string[];
      subjects: string[];
    },
  ) {
    return this.teachersService.createTeacher(body);
  }

  @Put('me/profile')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.TEACHER)
  updateMyProfile(
    @CurrentUser('id') userId: number,
    @Body()
    body: {
      name?: string;
      stage: Stage;
      curriculums: string[];
      subjects: string[];
    },
  ) {
    return this.teachersService.updateQualifications(userId, body);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateByAdmin(
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      name?: string;
      stage: Stage;
      curriculums: string[];
      subjects: string[];
      is_active?: boolean;
    },
  ) {
    return this.teachersService.updateQualifications(id, body);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { is_active: boolean },
  ) {
    return this.teachersService.updateStatus(id, !!body.is_active);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.teachersService.remove(id);
  }
}
