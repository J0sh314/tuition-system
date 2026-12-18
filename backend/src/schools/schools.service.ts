import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { School, SchoolTier } from '../entities/school.entity';

@Injectable()
export class SchoolsService {
  constructor(
    @InjectRepository(School)
    private readonly schoolRepository: Repository<School>,
  ) {}

  async findAll() {
    return this.schoolRepository.find({ order: { tier: 'ASC', name: 'ASC' } });
  }

  async create(data: { name: string; tier: SchoolTier; description?: string }) {
    const existing = await this.schoolRepository.findOne({
      where: { name: data.name.trim() },
    });
    if (existing) {
      throw new ConflictException(`School "${data.name}" already exists`);
    }
    const school = this.schoolRepository.create({
      name: data.name.trim(),
      tier: data.tier || SchoolTier.TIER_2,
      description: data.description?.trim() || null,
    });
    return this.schoolRepository.save(school);
  }

  async update(
    id: number,
    data: { name?: string; tier?: SchoolTier; description?: string },
  ) {
    const school = await this.schoolRepository.findOne({ where: { id } });
    if (!school) {
      throw new NotFoundException(`School #${id} not found`);
    }
    if (data.name !== undefined) school.name = data.name.trim();
    if (data.tier !== undefined) school.tier = data.tier;
    if (data.description !== undefined) school.description = data.description.trim() || null;
    return this.schoolRepository.save(school);
  }

  async remove(id: number) {
    const school = await this.schoolRepository.findOne({ where: { id } });
    if (!school) {
      throw new NotFoundException(`School #${id} not found`);
    }
    await this.schoolRepository.remove(school);
    return { message: 'School deleted successfully' };
  }
}
