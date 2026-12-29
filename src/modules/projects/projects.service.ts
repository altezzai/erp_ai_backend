import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op, Transaction } from 'sequelize';
import { Project } from './models/project.model';
import { ProjectCategory } from '../project-categories/models/project-category.model';
import { ProjectMember, ProjectMemberRole } from '../project-members/models/project-member.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Team } from '../teams/models/team.model';
import { TeamMember } from '../teams/models/team-member.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { CloneProjectDto, CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ProjectActivityService } from '../project-activity/project-activity.service';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(ProjectMember) private readonly memberModel: typeof ProjectMember,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Team) private readonly teamModel: typeof Team,
    @InjectModel(TeamMember) private readonly teamMemberModel: typeof TeamMember,
    private readonly sequelize: Sequelize,
    private readonly projectActivityService: ProjectActivityService,
    private readonly uploadsService: UploadsService,
  ) {}

  private async getTeamEmployeeIds(
    organizationId: string,
    teamId: string,
    transaction?: Transaction,
  ): Promise<string[]> {
    const [team, members] = await Promise.all([
      this.teamModel.findOne({
        where: { id: teamId, organizationId },
        attributes: ['id', 'leaderEmployeeId'],
        transaction,
      }),
      this.teamMemberModel.findAll({
        where: { organizationId, teamId },
        attributes: ['employeeId'],
        transaction,
      }),
    ]);

    const ids = new Set<string>();
    if (team?.leaderEmployeeId) {
      ids.add(team.leaderEmployeeId);
    }
    for (const m of members) {
      if (m.employeeId) ids.add(m.employeeId);
    }
    return Array.from(ids);
  }

  private async upsertProjectMember(
    organizationId: string,
    projectId: string,
    employeeId: string,
    projectRole: ProjectMemberRole,
    actorUserId: string,
    transaction?: Transaction,
  ): Promise<void> {
    const existing = await this.memberModel.findOne({
      where: { organizationId, projectId, employeeId },
      transaction,
    });
    if (existing) {
      if (existing.projectRole !== projectRole) {
        await existing.update({ projectRole, updatedBy: actorUserId }, { transaction });
      }
      return;
    }

    await this.memberModel.create(
      {
        organizationId,
        projectId,
        employeeId,
        projectRole,
        joinedAt: new Date(),
        createdBy: actorUserId,
        updatedBy: actorUserId,
      } as ProjectMember,
      { transaction },
    );
  }

  private async addMissingTeamMembers(
    organizationId: string,
    projectId: string,
    teamId: string,
    actorUserId: string,
    transaction?: Transaction,
  ): Promise<void> {
    const teamEmpIds = await this.getTeamEmployeeIds(organizationId, teamId, transaction);
    if (teamEmpIds.length === 0) return;

    const existing = await this.memberModel.findAll({
      where: { organizationId, projectId },
      attributes: ['employeeId'],
      transaction,
    });
    const existingIds = new Set(existing.map((m) => m.employeeId));
    const missingIds = teamEmpIds.filter((empId) => !existingIds.has(empId));

    if (missingIds.length === 0) return;

    await this.memberModel.bulkCreate(
      missingIds.map(
        (employeeId) =>
          ({
            organizationId,
            projectId,
            employeeId,
            projectRole: 'contributor',
            joinedAt: new Date(),
            createdBy: actorUserId,
            updatedBy: actorUserId,
          }) as ProjectMember,
      ),
      { transaction },
    );
  }

  async verifyProjectAccess(actor: AuthenticatedUser, projectId: string): Promise<Project> {
    const project = await this.projectModel.findOne({
      where: { id: projectId, organizationId: actor.organizationId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (
      actor.isSuperAdmin ||
      actor.roles.includes('org_admin') ||
      project.visibility === 'organization'
    ) {
      return project;
    }

    const employee = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!employee) {
      throw new ForbiddenException('You do not have access to this private project');
    }

    const membership = await this.memberModel.findOne({
      where: { organizationId: actor.organizationId, projectId: project.id, employeeId: employee.id },
    });
    if (!membership && project.projectManagerId !== employee.id && project.projectLeadId !== employee.id) {
      throw new ForbiddenException('You do not have access to this private project');
    }

    return project;
  }

  async findAll(
    actor: AuthenticatedUser,
    query: PaginationQueryDto & {
      status?: string;
      categoryId?: string;
      priority?: string;
      projectManagerId?: string;
      includeArchived?: string;
    },
  ) {
    const { page, limit } = normalizePagination(query, 12);
    const where: Record<string, unknown> = { organizationId: actor.organizationId };

    if (query.status) {
      where.status = query.status;
    } else if (query.includeArchived !== 'true') {
      where.status = { [Op.ne]: 'archived' };
    }
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.priority) where.priority = query.priority;
    if (query.projectManagerId) where.projectManagerId = query.projectManagerId;

    if (query.search) {
      where[Op.or as unknown as string] = [
        { name: { [Op.like]: `%${query.search}%` } },
        { projectKey: { [Op.like]: `%${query.search}%` } },
        { description: { [Op.like]: `%${query.search}%` } },
      ];
    }

    // Enforce visibility for non-admins
    const isOrgAdmin = actor.isSuperAdmin || actor.roles.includes('org_admin');
    if (!isOrgAdmin) {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      const memberRows = emp
        ? await this.memberModel.findAll({
            where: { organizationId: actor.organizationId, employeeId: emp.id },
            attributes: ['projectId'],
          })
        : [];
      const memberProjectIds = memberRows.map((m) => m.projectId);
      where[Op.and as unknown as string] = [
        {
          [Op.or]: [
            { visibility: 'organization' },
            ...(memberProjectIds.length > 0 ? [{ id: { [Op.in]: memberProjectIds } }] : []),
          ],
        },
      ];
    }

    const allowedSort = ['name', 'projectKey', 'status', 'priority', 'startDate', 'endDate', 'createdAt'];
    const sortBy = allowedSort.includes(query.sortBy ?? '') ? query.sortBy! : 'createdAt';
    const sortOrder = (query.sortOrder ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { rows, count } = await this.projectModel.findAndCountAll({
      where,
      include: [
        { model: ProjectCategory, attributes: ['id', 'name', 'code', 'color'] },
        {
          model: Employee,
          as: 'projectManager',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'projectLead',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        { model: Department, attributes: ['id', 'name', 'code'] },
        { model: Team, attributes: ['id', 'name', 'code'] },
        {
          model: ProjectMember,
          include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] }],
        },
      ],
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    // Attach real task completion progress per project
    const projectIds = rows.map((p) => p.id);
    const taskRows =
      projectIds.length > 0
        ? await this.taskModel.findAll({
            where: { organizationId: actor.organizationId, projectId: { [Op.in]: projectIds } },
            attributes: ['projectId'],
            include: [{ model: TaskStatus, attributes: ['category'] }],
          })
        : [];

    const progressMap = new Map<string, { total: number; completed: number }>();
    for (const t of taskRows) {
      if (t.status?.category === 'cancelled') continue;
      const entry = progressMap.get(t.projectId) ?? { total: 0, completed: 0 };
      entry.total += 1;
      if (t.status?.category === 'done') entry.completed += 1;
      progressMap.set(t.projectId, entry);
    }

    const items = rows.map((p) => {
      const stats = progressMap.get(p.id) ?? { total: 0, completed: 0 };
      const progress = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
      return {
        ...(p.toJSON() as unknown as Record<string, unknown>),
        memberCount: p.members?.length ?? 0,
        taskCount: stats.total,
        completedTaskCount: stats.completed,
        progress,
      };
    });

    return buildPaginatedResult(items, count, page, limit);
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    await this.verifyProjectAccess(actor, id);
    const project = await this.projectModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [
        { model: ProjectCategory, attributes: ['id', 'name', 'code', 'color'] },
        {
          model: Employee,
          as: 'projectManager',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'projectLead',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        { model: Department, attributes: ['id', 'name', 'code'] },
        { model: Team, attributes: ['id', 'name', 'code'] },
        {
          model: ProjectMember,
          include: [
            {
              model: Employee,
              attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'employmentStatus'],
            },
          ],
        },
      ],
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async create(actor: AuthenticatedUser, dto: CreateProjectDto) {
    const projectKey = dto.projectKey.toUpperCase().trim();
    const exists = await this.projectModel.findOne({
      where: { organizationId: actor.organizationId, projectKey },
      paranoid: false,
    });
    if (exists) {
      if (exists.deletedAt) {
        throw new ConflictException(
          'A deleted project with this project key is currently in Trash. Restore it or permanently delete it from Trash first.',
        );
      }
      throw new ConflictException(`Project key "${projectKey}" already exists in this organization`);
    }

    if (dto.projectManagerId) {
      const mgr = await this.employeeModel.findOne({
        where: { id: dto.projectManagerId, organizationId: actor.organizationId },
      });
      if (!mgr || mgr.employmentStatus !== 'active') {
        throw new BadRequestException('Project manager must be an active employee in your organization');
      }
    }

    if (dto.projectLeadId) {
      const lead = await this.employeeModel.findOne({
        where: { id: dto.projectLeadId, organizationId: actor.organizationId },
      });
      if (!lead || lead.employmentStatus !== 'active') {
        throw new BadRequestException('Project lead must be an active employee in your organization');
      }
    }

    const created = await this.sequelize.transaction(async (transaction) => {
      const project = await this.projectModel.create(
        {
          organizationId: actor.organizationId,
          name: dto.name.trim(),
          projectKey,
          description: dto.description ?? null,
          categoryId: dto.categoryId ?? null,
          projectType: dto.projectType ?? 'Software Development',
          priority: dto.priority ?? 'medium',
          status: dto.status ?? 'planning',
          startDate: dto.startDate ?? null,
          endDate: dto.endDate ?? null,
          projectManagerId: dto.projectManagerId ?? null,
          projectLeadId: dto.projectLeadId ?? null,
          departmentId: dto.departmentId ?? null,
          teamId: dto.teamId ?? null,
          visibility: dto.visibility ?? 'organization',
          budget: dto.budget ?? null,
          goals: dto.goals ?? null,
          nextTaskSequence: 100,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as Project,
        { transaction },
      );

      // Automatically enroll manager, lead, and creator (if employee) as project members
      const initialMembers = new Map<string, 'project_manager' | 'project_lead' | 'contributor'>();
      if (dto.projectManagerId) initialMembers.set(dto.projectManagerId, 'project_manager');
      if (dto.projectLeadId && !initialMembers.has(dto.projectLeadId)) {
        initialMembers.set(dto.projectLeadId, 'project_lead');
      }

      const creatorEmp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
        transaction,
      });
      if (creatorEmp && !initialMembers.has(creatorEmp.id)) {
        initialMembers.set(creatorEmp.id, 'project_manager');
      }

      if (dto.teamId) {
        const teamEmpIds = await this.getTeamEmployeeIds(
          actor.organizationId,
          dto.teamId,
          transaction,
        );
        for (const empId of teamEmpIds) {
          if (!initialMembers.has(empId)) {
            initialMembers.set(empId, 'contributor');
          }
        }
      }

      if (initialMembers.size > 0) {
        await this.memberModel.bulkCreate(
          Array.from(initialMembers.entries()).map(
            ([employeeId, projectRole]) =>
              ({
                organizationId: actor.organizationId,
                projectId: project.id,
                employeeId,
                projectRole,
                joinedAt: new Date(),
                createdBy: actor.userId,
                updatedBy: actor.userId,
              }) as ProjectMember,
          ),
          { transaction },
        );
      }

      return project;
    });

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: created.id,
      userId: actor.userId,
      activityType: 'project_created',
      summary: `Created project "${created.name}" (${created.projectKey})`,
    });

    return this.findOne(actor, created.id);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateProjectDto) {
    const project = await this.verifyProjectAccess(actor, id);
    const prevManagerId = project.projectManagerId;
    const prevLeadId = project.projectLeadId;
    const prevTeamId = project.teamId;

    await this.sequelize.transaction(async (transaction) => {
      await project.update(
        {
          ...dto,
          name: dto.name ? dto.name.trim() : project.name,
          updatedBy: actor.userId,
        },
        { transaction },
      );

      if (dto.projectManagerId && dto.projectManagerId !== prevManagerId) {
        await this.upsertProjectMember(
          actor.organizationId,
          project.id,
          dto.projectManagerId,
          'project_manager',
          actor.userId,
          transaction,
        );
      }

      if (dto.projectLeadId && dto.projectLeadId !== prevLeadId) {
        await this.upsertProjectMember(
          actor.organizationId,
          project.id,
          dto.projectLeadId,
          'project_lead',
          actor.userId,
          transaction,
        );
      }

      if (dto.teamId && dto.teamId !== prevTeamId) {
        await this.addMissingTeamMembers(
          actor.organizationId,
          project.id,
          dto.teamId,
          actor.userId,
          transaction,
        );
      }
    });

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: project.id,
      userId: actor.userId,
      activityType: 'project_updated',
      summary: `Updated project "${project.name}"`,
    });

    return this.findOne(actor, project.id);
  }

  async archive(actor: AuthenticatedUser, id: string) {
    const project = await this.verifyProjectAccess(actor, id);
    await project.update({ status: 'archived', archivedAt: new Date(), updatedBy: actor.userId });
    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: project.id,
      userId: actor.userId,
      activityType: 'project_archived',
      summary: `Archived project "${project.name}"`,
    });
    return project;
  }

  async restore(actor: AuthenticatedUser, id: string) {
    const project = await this.projectModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    if (project.deletedAt) {
      await project.restore();
      await this.projectActivityService.log({
        organizationId: actor.organizationId,
        projectId: project.id,
        userId: actor.userId,
        activityType: 'project_restored',
        summary: `Restored project "${project.name}" from Trash`,
      });
      return this.findOne(actor, project.id);
    }

    await project.update({ status: 'in_progress', archivedAt: null, updatedBy: actor.userId });
    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: project.id,
      userId: actor.userId,
      activityType: 'project_restored',
      summary: `Restored project "${project.name}"`,
    });
    return project;
  }

  async findTrash(actor: AuthenticatedUser) {
    return this.projectModel.findAll({
      where: { organizationId: actor.organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: [
        'id',
        'name',
        'projectKey',
        'status',
        'priority',
        'projectType',
        'deletedAt',
        'createdAt',
      ],
      include: [{ model: ProjectCategory, attributes: ['id', 'name', 'code', 'color'] }],
      order: [['deletedAt', 'DESC']],
    });
  }

  async permanentDelete(actor: AuthenticatedUser, id: string) {
    const project = await this.projectModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    await this.sequelize.transaction(async (transaction) => {
      const replacements = { projectId: project.id, orgId: actor.organizationId };

      // Clean up task children for all tasks in this project (including soft-deleted tasks)
      await this.sequelize.query(
        'DELETE FROM task_reminders WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_attachments WHERE project_id = :projectId OR task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM comment_reactions WHERE comment_id IN (SELECT id FROM task_comments WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId))',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_comments WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_checklist_items WHERE checklist_id IN (SELECT id FROM task_checklists WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId))',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_checklists WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_assignees WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_watchers WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_dependencies WHERE source_task_id IN (SELECT id FROM tasks WHERE project_id = :projectId) OR target_task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_label_assignments WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM task_histories WHERE project_id = :projectId OR task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM backlog_items WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM sprint_tasks WHERE task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM worklogs WHERE project_id = :projectId OR task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM active_timers WHERE project_id = :projectId OR task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM dev_task_links WHERE project_id = :projectId OR task_id IN (SELECT id FROM tasks WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE tasks SET parent_task_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM tasks WHERE project_id = :projectId', {
        replacements,
        transaction,
      });

      // Clean up project-level dependent records
      await this.sequelize.query('DELETE FROM project_milestones WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM project_members WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM project_activities WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM workflow_assignments WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM sprints WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'DELETE FROM board_columns WHERE board_id IN (SELECT id FROM boards WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'DELETE FROM board_members WHERE board_id IN (SELECT id FROM boards WHERE project_id = :projectId)',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM boards WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM client_project_access WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'DELETE FROM client_deliverable_approvals WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM resource_allocations WHERE project_id = :projectId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM portfolio_projects WHERE project_id = :projectId', {
        replacements,
        transaction,
      });

      // Unlink nullable project references in HR, CRM, finance, documents, and portfolio tables
      await this.sequelize.query(
        'UPDATE employee_goals SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE crm_opportunities SET converted_project_id = NULL WHERE converted_project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE client_support_requests SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE enterprise_documents SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE contracts SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE expense_requests SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE invoices SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE portfolio_risks SET project_id = NULL WHERE project_id = :projectId',
        { replacements, transaction },
      );

      await project.destroy({ force: true, transaction });
    });

    return { permanentlyDeleted: true, id: project.id };
  }

  async clone(actor: AuthenticatedUser, id: string, dto: CloneProjectDto) {
    const source = await this.verifyProjectAccess(actor, id);
    return this.create(actor, {
      name: dto.name,
      projectKey: dto.projectKey,
      description: source.description ?? undefined,
      categoryId: source.categoryId,
      projectType: source.projectType,
      priority: source.priority,
      status: 'planning',
      projectManagerId: source.projectManagerId,
      projectLeadId: source.projectLeadId,
      departmentId: source.departmentId,
      teamId: source.teamId,
      visibility: source.visibility,
      goals: source.goals ?? undefined,
    });
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const project = await this.verifyProjectAccess(actor, id);
    const activeTasks = await this.taskModel.count({
      where: { organizationId: actor.organizationId, projectId: id },
    });
    if (activeTasks > 0) {
      throw new BadRequestException(
        `Cannot delete project "${project.name}" while it has ${activeTasks} active task(s). Archive the project instead or remove its tasks first.`,
      );
    }

    await project.destroy();
    return { deleted: true };
  }

  async uploadLogo(actor: AuthenticatedUser, id: string, file: Express.Multer.File) {
    const project = await this.verifyProjectAccess(actor, id);
    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'logos', ['image/']);
    await project.update({ logoUrl: saved.url, updatedBy: actor.userId });
    return { logoUrl: saved.url };
  }
}
