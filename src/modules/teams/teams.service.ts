import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { Team } from './models/team.model';
import { TeamMember } from './models/team-member.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { Organization } from '../organizations/models/organization.model';
import { CreateTeamDto, TeamMemberActionDto, UpdateTeamDto } from './dto/team.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@Injectable()
export class TeamsService {
  constructor(
    @InjectModel(Team) private readonly teamModel: typeof Team,
    @InjectModel(TeamMember) private readonly teamMemberModel: typeof TeamMember,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Organization) private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  private async validateActiveLeader(organizationId: string, leaderEmployeeId: string) {
    const leader = await this.employeeModel.findOne({
      where: { id: leaderEmployeeId, organizationId },
    });
    if (!leader) {
      throw new NotFoundException('Team leader not found in this organization');
    }
    if (leader.employmentStatus !== 'active') {
      throw new BadRequestException('Team leader must be an active employee');
    }
    return leader;
  }

  private async checkMultiTeamRule(organizationId: string, employeeId: string, excludeTeamId?: string) {
    const org = await this.organizationModel.findByPk(organizationId);
    const allowMulti = org?.settings?.allowMultiTeamMembership !== false;
    if (allowMulti) return;

    const where: Record<string, unknown> = { organizationId, employeeId };
    if (excludeTeamId) {
      where.teamId = { [Op.ne]: excludeTeamId };
    }
    const existingCount = await this.teamMemberModel.count({ where });
    if (existingCount > 0) {
      throw new BadRequestException(
        'Organization policy does not allow employees to belong to multiple teams',
      );
    }
  }

  async findAll(
    organizationId: string,
    query: PaginationQueryDto & { departmentId?: string; status?: string },
  ) {
    const { page, limit } = normalizePagination(query, 10);
    const where: Record<string, unknown> = { organizationId };

    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.status) where.status = query.status;
    if (query.search) {
      where[Op.or as unknown as string] = [
        { name: { [Op.like]: `%${query.search}%` } },
        { code: { [Op.like]: `%${query.search}%` } },
        { description: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const { rows, count } = await this.teamModel.findAndCountAll({
      where,
      include: [
        { model: Department, attributes: ['id', 'name', 'code'] },
        {
          model: Employee,
          as: 'leader',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'members',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
          through: { attributes: ['roleInTeam', 'joinedAt'] },
        },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    const items = rows.map((t) => {
      const json = t.toJSON() as unknown as Record<string, unknown>;
      return { ...json, memberCount: t.members?.length ?? 0 };
    });

    return buildPaginatedResult(items, count, page, limit);
  }

  async findOne(organizationId: string, id: string) {
    const team = await this.teamModel.findOne({
      where: { id, organizationId },
      include: [
        { model: Department, attributes: ['id', 'name', 'code'] },
        {
          model: Employee,
          as: 'leader',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'members',
          attributes: [
            'id',
            'employeeCode',
            'firstName',
            'lastName',
            'email',
            'profilePhotoUrl',
            'employmentStatus',
          ],
          include: [{ model: Designation, attributes: ['id', 'name'] }],
          through: { attributes: ['roleInTeam', 'joinedAt'] },
        },
      ],
    });
    if (!team) {
      throw new NotFoundException('Team not found');
    }
    return team;
  }

  async create(actor: AuthenticatedUser, dto: CreateTeamDto) {
    const code = dto.code.toUpperCase().trim();
    const existing = await this.teamModel.findOne({
      where: { organizationId: actor.organizationId, code },
      paranoid: false,
    });
    if (existing) {
      if (existing.deletedAt) {
        throw new ConflictException(
          'A deleted team with this code is currently in Trash. Restore it or permanently delete it from Trash first.',
        );
      }
      throw new ConflictException(`Team code "${code}" already exists`);
    }

    if (dto.departmentId) {
      const dept = await this.departmentModel.findOne({
        where: { id: dto.departmentId, organizationId: actor.organizationId },
      });
      if (!dept) throw new NotFoundException('Department not found');
    }

    if (dto.leaderEmployeeId) {
      await this.validateActiveLeader(actor.organizationId, dto.leaderEmployeeId);
    }

    const created = await this.sequelize.transaction(async (transaction) => {
      const team = await this.teamModel.create(
        {
          organizationId: actor.organizationId,
          name: dto.name.trim(),
          code,
          description: dto.description ?? null,
          departmentId: dto.departmentId ?? null,
          leaderEmployeeId: dto.leaderEmployeeId ?? null,
          status: 'active',
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as Team,
        { transaction },
      );

      const memberSet = new Set<string>(dto.memberIds ?? []);
      if (dto.leaderEmployeeId) {
        memberSet.add(dto.leaderEmployeeId);
      }

      if (memberSet.size > 0) {
        const validEmployees = await this.employeeModel.findAll({
          where: { id: Array.from(memberSet), organizationId: actor.organizationId },
          transaction,
        });
        await this.teamMemberModel.bulkCreate(
          validEmployees.map(
            (emp) =>
              ({
                organizationId: actor.organizationId,
                teamId: team.id,
                employeeId: emp.id,
                roleInTeam: emp.id === dto.leaderEmployeeId ? 'leader' : 'member',
                joinedAt: new Date(),
                createdBy: actor.userId,
              }) as TeamMember,
          ),
          { transaction },
        );
      }

      return team;
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: created.id,
      action: 'created',
      summary: `Created team "${created.name}" (${created.code})`,
    });

    return this.findOne(actor.organizationId, created.id);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateTeamDto) {
    const team = await this.teamModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!team) throw new NotFoundException('Team not found');

    if (dto.leaderEmployeeId) {
      await this.validateActiveLeader(actor.organizationId, dto.leaderEmployeeId);
    }

    await team.update({
      name: dto.name ? dto.name.trim() : team.name,
      code: dto.code ? dto.code.toUpperCase().trim() : team.code,
      description: dto.description !== undefined ? dto.description : team.description,
      departmentId: dto.departmentId !== undefined ? dto.departmentId : team.departmentId,
      leaderEmployeeId:
        dto.leaderEmployeeId !== undefined ? dto.leaderEmployeeId : team.leaderEmployeeId,
      status: dto.status ?? team.status,
      updatedBy: actor.userId,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'updated',
      summary: `Updated team "${team.name}"`,
    });

    return this.findOne(actor.organizationId, team.id);
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const team = await this.teamModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!team) throw new NotFoundException('Team not found');

    await this.teamMemberModel.destroy({ where: { teamId: team.id, organizationId: actor.organizationId } });
    await team.destroy();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'deleted',
      summary: `Deleted team "${team.name}"`,
    });

    return { deleted: true };
  }

  async findTrash(organizationId: string) {
    return this.teamModel.findAll({
      where: { organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: ['id', 'name', 'code', 'description', 'status', 'deletedAt', 'createdAt'],
      include: [{ model: Department, attributes: ['id', 'name', 'code'], paranoid: false }],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restore(actor: AuthenticatedUser, id: string) {
    const team = await this.teamModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!team) throw new NotFoundException('Team not found');
    if (!team.deletedAt) {
      throw new BadRequestException('Team is not in Trash');
    }

    await team.restore();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'restored',
      summary: `Restored team "${team.name}" (${team.code}) from Trash`,
    });

    return this.findOne(actor.organizationId, team.id);
  }

  async permanentDelete(actor: AuthenticatedUser, id: string) {
    const team = await this.teamModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!team) throw new NotFoundException('Team not found');

    await this.sequelize.transaction(async (transaction) => {
      const replacements = { teamId: team.id, orgId: actor.organizationId };
      await this.sequelize.query('DELETE FROM team_members WHERE team_id = :teamId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'UPDATE projects SET team_id = NULL WHERE organization_id = :orgId AND team_id = :teamId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE boards SET team_id = NULL WHERE team_id = :teamId',
        { replacements, transaction },
      );
      await team.destroy({ force: true, transaction });
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'permanently_deleted',
      summary: `Permanently deleted team "${team.name}" (${team.code})`,
    });

    return { permanentlyDeleted: true, id: team.id };
  }

  async addMember(actor: AuthenticatedUser, teamId: string, dto: TeamMemberActionDto) {
    const team = await this.teamModel.findOne({
      where: { id: teamId, organizationId: actor.organizationId },
    });
    if (!team) throw new NotFoundException('Team not found');

    const emp = await this.employeeModel.findOne({
      where: { id: dto.employeeId, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    await this.checkMultiTeamRule(actor.organizationId, emp.id, teamId);

    await this.teamMemberModel.findOrCreate({
      where: { teamId: team.id, employeeId: emp.id },
      defaults: {
        organizationId: actor.organizationId,
        teamId: team.id,
        employeeId: emp.id,
        roleInTeam: dto.roleInTeam ?? 'member',
        joinedAt: new Date(),
        createdBy: actor.userId,
      } as TeamMember,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'member_added',
      summary: `Added ${emp.firstName} ${emp.lastName} to team "${team.name}"`,
    });

    return this.findOne(actor.organizationId, team.id);
  }

  async removeMember(actor: AuthenticatedUser, teamId: string, employeeId: string) {
    const team = await this.teamModel.findOne({
      where: { id: teamId, organizationId: actor.organizationId },
    });
    if (!team) throw new NotFoundException('Team not found');

    await this.teamMemberModel.destroy({
      where: { organizationId: actor.organizationId, teamId, employeeId },
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: team.id,
      action: 'member_removed',
      summary: `Removed member ${employeeId} from team "${team.name}"`,
    });

    return { removed: true };
  }

  async transferMember(actor: AuthenticatedUser, teamId: string, dto: TeamMemberActionDto) {
    if (!dto.targetTeamId) {
      throw new BadRequestException('targetTeamId is required');
    }
    const targetTeam = await this.teamModel.findOne({
      where: { id: dto.targetTeamId, organizationId: actor.organizationId },
    });
    if (!targetTeam) throw new NotFoundException('Target team not found');

    await this.sequelize.transaction(async (transaction) => {
      await this.teamMemberModel.destroy({
        where: { organizationId: actor.organizationId, teamId, employeeId: dto.employeeId },
        transaction,
      });
      await this.teamMemberModel.findOrCreate({
        where: { teamId: targetTeam.id, employeeId: dto.employeeId },
        defaults: {
          organizationId: actor.organizationId,
          teamId: targetTeam.id,
          employeeId: dto.employeeId,
          roleInTeam: dto.roleInTeam ?? 'member',
          joinedAt: new Date(),
          createdBy: actor.userId,
        } as TeamMember,
        transaction,
      });
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'team',
      entityId: targetTeam.id,
      action: 'member_transferred',
      summary: `Transferred member ${dto.employeeId} to team "${targetTeam.name}"`,
    });

    return { transferred: true, targetTeamId: targetTeam.id };
  }
}
