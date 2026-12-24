import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmployeeSkill, Skill } from './models/skill.model';
import { SkillManagementService } from './skill-management.service';
import { SkillManagementController } from './skill-management.controller';

@Module({
  imports: [SequelizeModule.forFeature([Skill, EmployeeSkill])],
  controllers: [SkillManagementController],
  providers: [SkillManagementService],
  exports: [SkillManagementService, SequelizeModule],
})
export class SkillManagementModule {}
