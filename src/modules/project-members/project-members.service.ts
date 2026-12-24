import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { ProjectMember, ProjectMemberRole } from './models/project-member.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { TeamMember } from '../teams/models/team-member.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { ProjectsService } from '../projects/projects.service';
import { ProjectActivityService } from '../project-activity/project-activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AddProjectMemberDto } from './dto/project-member.dto';

@Injectable()
export class ProjectMembersService {
  constructor(
    @InjectModel(ProjectMember) private readonly memberModel: typeof ProjectMember,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(TeamMember) private readonly teamMemberModel: typeof TeamMember,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    private readonly projectsService: ProjectsService,
    private readonly projectActivityService: ProjectActivityService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findAll(actor: AuthenticatedUser, projectId: string, search?: string) {
    await this.projectsService.verifyProjectAccess(actor, projectId);

    const members = await this.memberModel.findAll({
      where: { organizationId: actor.organizationId, projectId },
      include: [
        {
          model: Employee,
          where: search
            ? {
                [Op.or]: [
                  { firstName: { [Op.like]: `%${search}%` } },
                  { lastName: { [Op.like]: `%${search}%` } },
                  { email: { [Op.like]: `%${search}%` } },
                ],
              }
            : undefined,
          attributes: [
            'id',
            'employeeCode',
            'firstName',
            'lastName',
            'email',
            'profilePhotoUrl',
            'employmentStatus',
            'userId',
          ],
          include: [
            { model: Department, attributes: ['id', 'name', 'code'] },
            { model: Designation, attributes: ['id', 'name'] },
          ],
        },
      ],
      order: [['joinedAt', 'ASC']],
    });

    // Compute live task workload per member in this project
    const employeeIds = members.map((m) => m.employeeId);
    const assignments =
      employeeIds.length > 0
        ? await this.taskAssigneeModel.findAll({
            where: { organizationId: actor.organizationId, employeeId: { [Op.in]: employeeIds } },
            include: [
              {
                model: Task,
                where: { projectId },
                attributes: ['id', 'estimatedHours'],
                include: [{ model: TaskStatus, attributes: ['category'] }],
              },
            ],
          })
        : [];

    const workloadMap = new Map<string, { openTasks: number; completedTasks: number; totalHours: number }>();
    for (const a of assignments) {
      if (!a.task) continue;
      const entry = workloadMap.get(a.employeeId) ?? { openTasks: 0, completedTasks: 0, totalHours: 0 };
      if (a.task.status?.category === 'done') {
        entry.completedTasks += 1;
      } else if (a.task.status?.category !== 'cancelled') {
        entry.openTasks += 1;
        entry.totalHours += a.task.estimatedHours ?? 0;
      }
      workloadMap.set(a.employeeId, entry);
    }

    return members.map((m) => ({
      ...(m.toJSON() as unknown as Record<string, unknown>),
      workload: workloadMap.get(m.employeeId) ?? { openTasks: 0, completedTasks: 0, totalHours: 0 },
    }));
  }

  async addMember(actor: AuthenticatedUser, projectId: string, dto: AddProjectMemberDto) {
    const project = await this.projectsService.verifyProjectAccess(actor, projectId);
    const role: ProjectMemberRole = dto.projectRole ?? 'contributor';

    if (!dto.employeeId && !dto.teamId) {
      throw new BadRequestException('Either employeeId or teamId is required');
    }

    const targetEmployeeIds: string[] = [];
    if (dto.employeeId) {
      targetEmployeeIds.push(dto.employeeId);
    }
    if (dto.teamId) {
      const teamMembers = await this.teamMemberModel.findAll({
        where: { organizationId: actor.organizationId, teamId: dto.teamId },
      });
      teamMembers.forEach((tm) => targetEmployeeIds.push(tm.employeeId));
    }

    const uniqueIds = Array.from(new Set(targetEmployeeIds));
    const employees = await this.employeeModel.findAll({
      where: {
        id: { [Op.in]: uniqueIds },
        organizationId: actor.organizationId,
      },
    });

    if (dto.employeeId && employees.length === 0) {
      throw new NotFoundException('Employee not found in this organization');
    }

    const addedNames: string[] = [];
    for (const emp of employees) {
      if (emp.employmentStatus !== 'active') {
        if (dto.employeeId) {
          throw new BadRequestException('Only active employees can be added to a project');
        }
        continue;
      }

      const [, created] = await this.memberModel.findOrCreate({
        where: { projectId: project.id, employeeId: emp.id },
        defaults: {
          organizationId: actor.organizationId,
          projectId: project.id,
          employeeId: emp.id,
          projectRole: role,
          joinedAt: new Date(),
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as ProjectMember,
      });

      if (created) {
        addedNames.push(`${emp.firstName} ${emp.lastName}`);
        if (emp.userId && emp.userId !== actor.userId) {
          await this.notificationsService.create({
            organizationId: actor.organizationId,
            userId: emp.userId,
            title: `Added to project ${project.projectKey}`,
            message: `You have been added to "${project.name}" as ${role.replace('_', ' ')}.`,
            type: 'info',
            link: `/projects/${project.id}`,
          });
        }
      }
    }

    if (addedNames.length > 0) {
      await this.projectActivityService.log({
        organizationId: actor.organizationId,
        projectId: project.id,
        userId: actor.userId,
        activityType: 'member_added',
        summary: `Added ${addedNames.join(', ')} to project "${project.name}"`,
      });
    }

    return this.findAll(actor, projectId);
  }

  async updateRole(
    actor: AuthenticatedUser,
    projectId: string,
    memberId: string,
    projectRole: ProjectMemberRole,
  ) {
    const project = await this.projectsService.verifyProjectAccess(actor, projectId);
    const member = await this.memberModel.findOne({
      where: { id: memberId, projectId: project.id, organizationId: actor.organizationId },
      include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName'] }],
    });
    if (!member) throw new NotFoundException('Project member not found');

    await member.update({ projectRole, updatedBy: actor.userId });

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: project.id,
      userId: actor.userId,
      activityType: 'member_role_updated',
      summary: `Updated ${member.employee?.firstName ?? 'member'}'s role to ${projectRole.replace('_', ' ')}`,
    });

    return member;
  }

  async removeMember(actor: AuthenticatedUser, projectId: string, memberId: string) {
    const project = await this.projectsService.verifyProjectAccess(actor, projectId);
    const member = await this.memberModel.findOne({
      where: { id: memberId, projectId: project.id, organizationId: actor.organizationId },
      include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName'] }],
    });
    if (!member) throw new NotFoundException('Project member not found');

    await member.destroy();

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: project.id,
      userId: actor.userId,
      activityType: 'member_removed',
      summary: `Removed ${member.employee ? `${member.employee.firstName} ${member.employee.lastName}` : 'member'} from project`,
    });

    return { removed: true };
  }
}
