import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectCategory } from './models/project-category.model';
import { Project } from '../projects/models/project.model';
import { ProjectCategoriesService } from './project-categories.service';
import { ProjectCategoriesController } from './project-categories.controller';

@Module({
  imports: [SequelizeModule.forFeature([ProjectCategory, Project])],
  controllers: [ProjectCategoriesController],
  providers: [ProjectCategoriesService],
  exports: [ProjectCategoriesService, SequelizeModule],
})
export class ProjectCategoriesModule {}
