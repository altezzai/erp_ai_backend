import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Role } from './models/role.model';
import { UserRole } from './models/user-role.model';
import { Permission } from '../permissions/models/permission.model';
import { RolePermission } from '../permissions/models/role-permission.model';
import { User } from '../users/models/user.model';
import { RolesService } from './roles.service';
import { RolesController } from './roles.controller';

@Module({
  imports: [SequelizeModule.forFeature([Role, UserRole, Permission, RolePermission, User])],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService, SequelizeModule],
})
export class RolesModule {}
