import { Global, Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectActivity } from './models/project-activity.model';
import { ProjectActivityService } from './project-activity.service';
import { ProjectActivityController } from './project-activity.controller';

@Global()
@Module({
  imports: [SequelizeModule.forFeature([ProjectActivity])],
  controllers: [ProjectActivityController],
  providers: [ProjectActivityService],
  exports: [ProjectActivityService],
})
export class ProjectActivityModule {}
