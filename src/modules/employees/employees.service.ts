import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Employee } from './models/employee.model';
import { EmployeeDocument } from './models/employee-document.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { User } from '../users/models/user.model';
import { Role } from '../roles/models/role.model';
import { Team } from '../teams/models/team.model';
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UploadsService } from '../uploads/uploads.service';
import { AuthService } from '../auth/auth.service';
import { LeaveManagementService } from '../leave-management/leave-management.service';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(EmployeeDocument) private readonly documentModel: typeof EmployeeDocument,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Designation) private readonly designationModel: typeof Designation,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly activityLogsService: ActivityLogsService,
    private readonly uploadsService: UploadsService,
    private readonly authService: AuthService,
    private readonly leaveManagementService: LeaveManagementService,
  ) {}

  private async generateEmployeeCode(organizationId: string): Promise<string> {
    const count = await this.employeeModel.count({
      where: { organizationId },
      paranoid: false,
    });
    return `EMP-${String(count + 1).padStart(4, '0')}`;
  }

  async findAll(
    organizationId: string,
    query: PaginationQueryDto & {
      departmentId?: string;
      designationId?: string;
      employmentStatus?: string;
      employmentType?: string;
    },
  ) {
    const { page, limit } = normalizePagination(query, 10);
    const where: Record<string, unknown> = { organizationId };

    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.designationId) where.designationId = query.designationId;
    if (query.employmentStatus) where.employmentStatus = query.employmentStatus;
    if (query.employmentType) where.employmentType = query.employmentType;
    if (query.search) {
      where[Op.or as unknown as string] = [
        { firstName: { [Op.like]: `%${query.search}%` } },
        { lastName: { [Op.like]: `%${query.search}%` } },
        { email: { [Op.like]: `%${query.search}%` } },
        { employeeCode: { [Op.like]: `%${query.search}%` } },
        { workLocation: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const allowedSort = ['firstName', 'lastName', 'employeeCode', 'joiningDate', 'employmentStatus', 'createdAt'];
    const sortBy = allowedSort.includes(query.sortBy ?? '') ? query.sortBy! : 'createdAt';
    const sortOrder = (query.sortOrder ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { rows, count } = await this.employeeModel.findAndCountAll({
      where,
      include: [
        { model: Department, attributes: ['id', 'name', 'code'] },
        { model: Designation, attributes: ['id', 'name', 'code'] },
        { model: Employee, as: 'reportingManager', attributes: ['id', 'firstName', 'lastName', 'email'] },
        {
          model: User,
          attributes: ['id', 'email', 'status', 'lastLoginAt'],
          include: [{ model: Role, attributes: ['id', 'name', 'slug'] }],
        },
      ],
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    return buildPaginatedResult(rows, count, page, limit);
  }

  async findOne(organizationId: string, id: string) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId },
      include: [
        { model: Department, attributes: ['id', 'name', 'code'] },
        { model: Designation, attributes: ['id', 'name', 'code', 'level'] },
        {
          model: Employee,
          as: 'reportingManager',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: User,
          attributes: ['id', 'email', 'status', 'lastLoginAt', 'isEmailVerified'],
          include: [{ model: Role, attributes: ['id', 'name', 'slug'] }],
        },
        { model: Team, attributes: ['id', 'name', 'code', 'status'] },
        { model: EmployeeDocument },
      ],
    });
    if (!emp) {
      throw new NotFoundException('Employee not found');
    }
    return emp;
  }

  async create(actor: AuthenticatedUser, dto: CreateEmployeeDto) {
    const email = dto.email.toLowerCase().trim();
    const existingEmail = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, email },
      paranoid: false,
    });
    if (existingEmail) {
      if (existingEmail.deletedAt) {
        throw new ConflictException(
          'A deleted employee with this email is currently in Trash. Restore it or permanently delete it from Trash first.',
        );
      }
      throw new ConflictException(`Employee with email "${email}" already exists`);
    }

    const employeeCode = dto.employeeCode?.trim().toUpperCase() || (await this.generateEmployeeCode(actor.organizationId));
    const existingCode = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, employeeCode },
      paranoid: false,
    });
    if (existingCode) {
      if (existingCode.deletedAt) {
        throw new ConflictException(
          'A deleted employee with this employee code is currently in Trash. Restore it or permanently delete it from Trash first.',
        );
      }
      throw new ConflictException(`Employee code "${employeeCode}" already exists`);
    }

    if (dto.departmentId) {
      const dept = await this.departmentModel.findOne({
        where: { id: dto.departmentId, organizationId: actor.organizationId },
      });
      if (!dept) throw new NotFoundException('Department not found in this organization');
    }
    if (dto.designationId) {
      const des = await this.designationModel.findOne({
        where: { id: dto.designationId, organizationId: actor.organizationId },
      });
      if (!des) throw new NotFoundException('Designation not found in this organization');
    }
    if (dto.reportingManagerId) {
      const mgr = await this.employeeModel.findOne({
        where: { id: dto.reportingManagerId, organizationId: actor.organizationId },
      });
      if (!mgr) throw new NotFoundException('Reporting manager not found in this organization');
    }

    const emp = await this.employeeModel.create({
      organizationId: actor.organizationId,
      employeeCode,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      email,
      phone: dto.phone ?? null,
      gender: dto.gender ?? null,
      dateOfBirth: dto.dateOfBirth ?? null,
      designationId: dto.designationId ?? null,
      departmentId: dto.departmentId ?? null,
      reportingManagerId: dto.reportingManagerId ?? null,
      joiningDate: dto.joiningDate ?? null,
      employmentType: dto.employmentType ?? 'full_time',
      employmentStatus: dto.employmentStatus ?? 'active',
      workPolicy: dto.workPolicy ?? 'office_only',
      workLocation: dto.workLocation ?? null,
      skills: dto.skills ?? [],
      experienceYears: dto.experienceYears ?? 0,
      emergencyContact: dto.emergencyContact ?? null,
      address: dto.address ?? null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Employee);

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'created',
      summary: `Added employee ${emp.firstName} ${emp.lastName} (${emp.employeeCode})`,
    });

    try {
      await this.leaveManagementService.allocateForEmployee(actor.organizationId, emp.id);
    } catch {
      // Do not fail employee creation if leave balances cannot be pre-allocated
    }

    let invitation: Record<string, unknown> | null = null;
    if (dto.sendInvitation) {
      invitation = await this.authService.inviteUser(actor, {
        email: emp.email,
        employeeId: emp.id,
        roleId: dto.inviteRoleId,
      });
    }

    const fullEmployee = await this.findOne(actor.organizationId, emp.id);
    return {
      employee: fullEmployee,
      invitation,
      ...(invitation
        ? {
            activationUrl: invitation.activationUrl,
            emailSent: invitation.emailSent,
          }
        : {}),
    };
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateEmployeeDto) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    if (dto.reportingManagerId && dto.reportingManagerId === id) {
      throw new BadRequestException('An employee cannot be their own reporting manager');
    }

    await emp.update({
      ...dto,
      email: dto.email ? dto.email.toLowerCase().trim() : emp.email,
      updatedBy: actor.userId,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'updated',
      summary: `Updated employee ${emp.firstName} ${emp.lastName}`,
    });

    return this.findOne(actor.organizationId, emp.id);
  }

  async updateStatus(
    actor: AuthenticatedUser,
    id: string,
    employmentStatus: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated',
  ) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    await emp.update({ employmentStatus, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'status_changed',
      summary: `Changed ${emp.firstName} ${emp.lastName} status to ${employmentStatus}`,
    });

    return emp;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    await emp.destroy();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'deleted',
      summary: `Removed employee ${emp.firstName} ${emp.lastName} (${emp.employeeCode})`,
    });

    return { deleted: true };
  }

  async findTrash(organizationId: string) {
    return this.employeeModel.findAll({
      where: { organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: [
        'id',
        'employeeCode',
        'firstName',
        'lastName',
        'email',
        'phone',
        'employmentStatus',
        'employmentType',
        'profilePhotoUrl',
        'deletedAt',
        'createdAt',
      ],
      include: [
        { model: Department, attributes: ['id', 'name', 'code'], paranoid: false },
        { model: Designation, attributes: ['id', 'name', 'code'], paranoid: false },
      ],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restore(actor: AuthenticatedUser, id: string) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!emp) throw new NotFoundException('Employee not found');
    if (!emp.deletedAt) {
      throw new BadRequestException('Employee is not in Trash');
    }

    await emp.restore();

    if (emp.userId) {
      const user = await this.userModel.findOne({
        where: { id: emp.userId, organizationId: actor.organizationId },
        paranoid: false,
      });
      if (user) {
        if (user.deletedAt) {
          await user.restore();
        }
        if (user.status !== 'active') {
          await user.update({ status: 'active', updatedBy: actor.userId });
        }
      }
    }

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'restored',
      summary: `Restored employee ${emp.firstName} ${emp.lastName} (${emp.employeeCode}) from Trash`,
    });

    return this.findOne(actor.organizationId, emp.id);
  }

  async permanentDelete(actor: AuthenticatedUser, id: string) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!emp) throw new NotFoundException('Employee not found');

    await this.sequelize.transaction(async (transaction) => {
      const replacements = { empId: emp.id, orgId: actor.organizationId, email: emp.email };

      // Unlink nullable employee FK references
      await this.sequelize.query(
        'UPDATE employees SET reporting_manager_id = NULL WHERE organization_id = :orgId AND reporting_manager_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE departments SET head_employee_id = NULL WHERE organization_id = :orgId AND head_employee_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE teams SET leader_employee_id = NULL WHERE organization_id = :orgId AND leader_employee_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE projects SET project_manager_id = NULL WHERE organization_id = :orgId AND project_manager_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE projects SET project_lead_id = NULL WHERE organization_id = :orgId AND project_lead_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE tasks SET primary_assignee_id = NULL WHERE organization_id = :orgId AND primary_assignee_id = :empId',
        { replacements, transaction },
      );
      await this.sequelize.query(
        'UPDATE tasks SET reporter_employee_id = NULL WHERE organization_id = :orgId AND reporter_employee_id = :empId',
        { replacements, transaction },
      );

      // Delete dependent join/invitation/document records
      await this.sequelize.query(
        'DELETE FROM user_invitations WHERE organization_id = :orgId AND (employee_id = :empId OR email = :email)',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM employee_documents WHERE employee_id = :empId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM team_members WHERE employee_id = :empId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM project_members WHERE employee_id = :empId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM task_assignees WHERE employee_id = :empId', {
        replacements,
        transaction,
      });

      const linkedUserId = emp.userId;
      await emp.destroy({ force: true, transaction });

      if (linkedUserId && linkedUserId !== actor.userId) {
        const userRepl = { userId: linkedUserId };
        await this.sequelize.query('DELETE FROM user_sessions WHERE user_id = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.sequelize.query('DELETE FROM password_resets WHERE user_id = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.sequelize.query('DELETE FROM user_roles WHERE user_id = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.sequelize.query('DELETE FROM login_histories WHERE user_id = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.sequelize.query('DELETE FROM notifications WHERE user_id = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.sequelize.query('DELETE FROM task_attachments WHERE uploaded_by = :userId', {
          replacements: userRepl,
          transaction,
        });
        await this.userModel.destroy({
          where: { id: linkedUserId, organizationId: actor.organizationId },
          force: true,
          transaction,
        });
      }
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'permanently_deleted',
      summary: `Permanently deleted employee ${emp.firstName} ${emp.lastName} (${emp.employeeCode})`,
    });

    return { permanentlyDeleted: true, id: emp.id };
  }

  async uploadPhoto(actor: AuthenticatedUser, id: string, file: Express.Multer.File) {
    const emp = await this.employeeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'avatars', ['image/']);
    await emp.update({ profilePhotoUrl: saved.url, updatedBy: actor.userId });

    return { profilePhotoUrl: saved.url };
  }

  async uploadDocument(
    actor: AuthenticatedUser,
    employeeId: string,
    file: Express.Multer.File,
    title?: string,
    category = 'general',
  ) {
    const emp = await this.employeeModel.findOne({
      where: { id: employeeId, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'documents', [
      'application/pdf',
      'image/',
      'text/',
      'application/msword',
      'application/vnd.openxmlformats-officedocument',
    ]);

    const doc = await this.documentModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      title: title || saved.fileName,
      category,
      fileName: saved.fileName,
      fileUrl: saved.url,
      mimeType: saved.mimeType,
      fileSize: saved.fileSize,
      uploadedBy: actor.userId,
    } as EmployeeDocument);

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'employee',
      entityId: emp.id,
      action: 'document_uploaded',
      summary: `Uploaded document "${doc.title}" for ${emp.firstName} ${emp.lastName}`,
    });

    return doc;
  }

  async deleteDocument(actor: AuthenticatedUser, employeeId: string, docId: string) {
    const doc = await this.documentModel.findOne({
      where: { id: docId, employeeId, organizationId: actor.organizationId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    await doc.destroy();
    return { deleted: true };
  }

  async exportCsv(organizationId: string): Promise<string> {
    const employees = await this.employeeModel.findAll({
      where: { organizationId },
      include: [
        { model: Department, attributes: ['name', 'code'] },
        { model: Designation, attributes: ['name'] },
      ],
      order: [['employeeCode', 'ASC']],
    });

    const escape = (val: unknown) => {
      const str = val == null ? '' : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      'employeeCode',
      'firstName',
      'lastName',
      'email',
      'phone',
      'department',
      'designation',
      'employmentType',
      'employmentStatus',
      'joiningDate',
      'workLocation',
      'experienceYears',
    ];

    const lines = [headers.join(',')];
    for (const e of employees) {
      lines.push(
        [
          e.employeeCode,
          e.firstName,
          e.lastName,
          e.email,
          e.phone ?? '',
          e.department?.name ?? '',
          e.designation?.name ?? '',
          e.employmentType,
          e.employmentStatus,
          e.joiningDate ?? '',
          e.workLocation ?? '',
          e.experienceYears,
        ]
          .map(escape)
          .join(','),
      );
    }
    return lines.join('\n');
  }

  async importCsv(actor: AuthenticatedUser, file: Express.Multer.File) {
    if (!file) throw new BadRequestException('CSV file is required');
    const content = file.buffer.toString('utf-8').trim();
    const lines = content.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      throw new BadRequestException('CSV file must include a header row and at least one data row');
    }

    const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
    const idx = (name: string) => headers.indexOf(name.toLowerCase());

    const created: string[] = [];
    const errors: { row: number; message: string }[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      const firstName = cols[idx('firstname')] || cols[idx('first_name')];
      const lastName = cols[idx('lastname')] || cols[idx('last_name')];
      const email = cols[idx('email')];

      if (!firstName || !lastName || !email) {
        errors.push({ row: i + 1, message: 'firstName, lastName, and email are required' });
        continue;
      }

      try {
        const res = await this.create(actor, {
          firstName,
          lastName,
          email,
          phone: cols[idx('phone')] || undefined,
          workLocation: cols[idx('worklocation')] || cols[idx('work_location')] || undefined,
          joiningDate: cols[idx('joiningdate')] || cols[idx('joining_date')] || undefined,
        });
        created.push(res.employee.email);
      } catch (err) {
        errors.push({ row: i + 1, message: (err as Error).message });
      }
    }

    return { importedCount: created.length, failedCount: errors.length, errors };
  }
}
