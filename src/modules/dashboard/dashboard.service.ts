import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { Team } from '../teams/models/team.model';
import { ActivityLog } from '../activity-logs/models/activity-log.model';
import { UserInvitation } from '../auth/models/user-invitation.model';
import { Notification } from '../notifications/models/notification.model';
import { User } from '../users/models/user.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Team) private readonly teamModel: typeof Team,
    @InjectModel(ActivityLog) private readonly activityLogModel: typeof ActivityLog,
    @InjectModel(UserInvitation) private readonly invitationModel: typeof UserInvitation,
    @InjectModel(Notification) private readonly notificationModel: typeof Notification,
  ) {}

  async getAdminDashboard(organizationId: string) {
    const [
      totalEmployees,
      activeEmployees,
      inactiveEmployees,
      totalDepartments,
      totalTeams,
      recentEmployees,
      departments,
      allEmployees,
      recentActivities,
    ] = await Promise.all([
      this.employeeModel.count({ where: { organizationId } }),
      this.employeeModel.count({ where: { organizationId, employmentStatus: 'active' } }),
      this.employeeModel.count({
        where: { organizationId, employmentStatus: { [Op.ne]: 'active' } },
      }),
      this.departmentModel.count({ where: { organizationId } }),
      this.teamModel.count({ where: { organizationId } }),
      this.employeeModel.findAll({
        where: { organizationId },
        include: [
          { model: Department, attributes: ['id', 'name', 'code'] },
          { model: Designation, attributes: ['id', 'name'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 6,
      }),
      this.departmentModel.findAll({
        where: { organizationId },
        include: [{ model: Employee, as: 'employees', attributes: ['id'] }],
        order: [['name', 'ASC']],
      }),
      this.employeeModel.findAll({
        where: { organizationId },
        attributes: ['employmentType', 'employmentStatus'],
      }),
      this.activityLogModel.findAll({
        where: { organizationId },
        include: [{ model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName', 'email'] }],
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
    ]);

    const departmentDistribution = departments.map((d) => ({
      id: d.id,
      name: d.name,
      code: d.code,
      count: d.employees?.length ?? 0,
    }));

    const typeCounts: Record<string, number> = {};
    for (const emp of allEmployees) {
      typeCounts[emp.employmentType] = (typeCounts[emp.employmentType] ?? 0) + 1;
    }
    const employeeDistribution = Object.entries(typeCounts).map(([type, count]) => ({
      type,
      count,
    }));

    return {
      stats: {
        totalEmployees,
        activeEmployees,
        inactiveEmployees,
        totalDepartments,
        totalTeams,
      },
      recentEmployees,
      departmentDistribution,
      employeeDistribution,
      recentActivities,
      extensionSlots: {
        level2Projects: { enabled: false, label: 'Project & Task Management (Level 2)' },
      },
    };
  }

  async getHrDashboard(organizationId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [
      totalEmployees,
      activeEmployees,
      newJoiners,
      pendingInvitations,
      departments,
      recentActivities,
    ] = await Promise.all([
      this.employeeModel.count({ where: { organizationId } }),
      this.employeeModel.count({ where: { organizationId, employmentStatus: 'active' } }),
      this.employeeModel.findAll({
        where: { organizationId, createdAt: { [Op.gte]: thirtyDaysAgo } },
        include: [
          { model: Department, attributes: ['id', 'name'] },
          { model: Designation, attributes: ['id', 'name'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
      this.invitationModel.findAll({
        where: { organizationId, status: 'pending' },
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
      this.departmentModel.findAll({
        where: { organizationId },
        include: [{ model: Employee, as: 'employees', attributes: ['id'] }],
      }),
      this.activityLogModel.findAll({
        where: { organizationId, entityType: { [Op.in]: ['employee', 'invitation', 'department'] } },
        include: [{ model: User, as: 'actor', attributes: ['id', 'firstName', 'lastName'] }],
        order: [['createdAt', 'DESC']],
        limit: 10,
      }),
    ]);

    return {
      stats: {
        totalEmployees,
        activeEmployees,
        newJoinersCount: newJoiners.length,
        pendingInvitationsCount: pendingInvitations.length,
      },
      newJoiners,
      pendingInvitations,
      departmentDistribution: departments.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        count: d.employees?.length ?? 0,
      })),
      recentActivities,
    };
  }

  async getEmployeeDashboard(actor: AuthenticatedUser) {
    const [employee, notifications] = await Promise.all([
      this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
        include: [
          { model: Department, attributes: ['id', 'name', 'code'] },
          { model: Designation, attributes: ['id', 'name', 'code'] },
          {
            model: Employee,
            as: 'reportingManager',
            attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
          },
          {
            model: Team,
            attributes: ['id', 'name', 'code', 'description'],
            include: [
              {
                model: Employee,
                as: 'leader',
                attributes: ['id', 'firstName', 'lastName', 'email'],
              },
            ],
          },
        ],
      }),
      this.notificationModel.findAll({
        where: { organizationId: actor.organizationId, userId: actor.userId },
        order: [['createdAt', 'DESC']],
        limit: 8,
      }),
    ]);

    return {
      employee,
      notifications,
      extensionSlots: {
        level2MyTasks: { enabled: false, label: 'My Tasks & Sprints (Level 2)' },
      },
    };
  }
}
