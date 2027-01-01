import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { randomUUID } from 'crypto';
import {
  extractOfficeGeofence,
  extractWeeklyTargetHours,
  Organization,
} from '../organizations/models/organization.model';
import { User } from '../users/models/user.model';
import { Role } from '../roles/models/role.model';
import { UserRole } from '../roles/models/user-role.model';
import { Employee } from '../employees/models/employee.model';
import { UserSession } from './models/user-session.model';
import { LoginHistory } from './models/login-history.model';
import { UserInvitation } from './models/user-invitation.model';
import { PasswordReset } from './models/password-reset.model';
import { UsersService } from '../users/users.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { UploadsService } from '../uploads/uploads.service';
import {
  ActivateAccountDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  InviteUserDto,
  LoginDto,
  ResetPasswordDto,
} from './dto/auth.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly sequelize: Sequelize,
    private readonly activityLogsService: ActivityLogsService,
    private readonly notificationsService: NotificationsService,
    private readonly mailService: MailService,
    private readonly uploadsService: UploadsService,
    @InjectModel(Organization) private readonly organizationModel: typeof Organization,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(Role) private readonly roleModel: typeof Role,
    @InjectModel(UserRole) private readonly userRoleModel: typeof UserRole,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(UserSession) private readonly sessionModel: typeof UserSession,
    @InjectModel(LoginHistory) private readonly loginHistoryModel: typeof LoginHistory,
    @InjectModel(UserInvitation) private readonly invitationModel: typeof UserInvitation,
    @InjectModel(PasswordReset) private readonly passwordResetModel: typeof PasswordReset,
  ) {}

  private hashToken(raw: string): string {
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  private getRefreshSecret(): string {
    return this.configService.get<string>('JWT_REFRESH_SECRET', 'dev_refresh_secret_change_me');
  }

  private getFrontendBaseUrl(): string {
    const raw = this.configService.get<string>('FRONTEND_URL') ?? '';
    const primary = raw
      .split(',')
      .map((u) => u.trim())
      .find((u) => u.length > 0);
    if (!primary) {
      this.logger.warn('FRONTEND_URL is not configured in environment variables');
      return '';
    }
    return primary.replace(/\/+$/, '');
  }

  private async issueTokens(user: User, meta: RequestMeta, existingFamily?: string) {
    const tokenFamily = existingFamily ?? randomUUID();
    const sessionId = randomUUID();
    const expiresDays = 7;
    const expiresAt = new Date(Date.now() + expiresDays * 24 * 60 * 60 * 1000);

    const payload = {
      sub: user.id,
      email: user.email,
      organizationId: user.organizationId,
      sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'),
      expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
    });

    const refreshToken = await this.jwtService.signAsync(
      { ...payload, jti: randomUUID(), family: tokenFamily },
      {
        secret: this.getRefreshSecret(),
        expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
      },
    );

    await this.sessionModel.create({
      id: sessionId,
      userId: user.id,
      organizationId: user.organizationId,
      refreshTokenHash: this.hashToken(refreshToken),
      tokenFamily,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
      expiresAt,
      lastUsedAt: new Date(),
    } as UserSession);

    return { accessToken, refreshToken, sessionId, expiresAt };
  }

  private formatUserResponse(user: User) {
    const roles = (user.roles ?? []).filter((r) => r.status === 'active');
    const isSuperAdmin = roles.some((r) => r.isSuperAdmin);
    const permissions = Array.from(
      new Set(roles.flatMap((r) => (r.permissions ?? []).map((p) => p.key))),
    );

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      status: user.status,
      organizationId: user.organizationId,
      organization: user.organization
        ? {
            id: user.organization.id,
            name: user.organization.name,
            code: user.organization.code,
            logoUrl: user.organization.logoUrl,
            signatureUrl: user.organization.signatureUrl,
            email: user.organization.email,
            billingEmail: user.organization.billingEmail,
            gstin: user.organization.gstin,
            phone: user.organization.phone,
            address: user.organization.address,
            city: user.organization.city,
            state: user.organization.state,
            postalCode: user.organization.postalCode,
            timezone: user.organization.timezone,
            currency: user.organization.currency,
            ...extractOfficeGeofence(user.organization.settings),
            defaultWeeklyTargetHours: extractWeeklyTargetHours(user.organization.settings),
          }
        : null,
      roles: roles.map((r) => ({ id: r.id, name: r.name, slug: r.slug, isSuperAdmin: r.isSuperAdmin })),
      permissions,
      isSuperAdmin,
      lastLoginAt: user.lastLoginAt,
    };
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.usersService.findByEmail(email);

    if (!user) {
      await this.loginHistoryModel.create({
        email,
        status: 'failed',
        failureReason: 'Invalid credentials',
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      } as LoginHistory);
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'active') {
      await this.loginHistoryModel.create({
        userId: user.id,
        organizationId: user.organizationId,
        email,
        status: 'failed',
        failureReason: `Account is ${user.status}`,
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      } as LoginHistory);
      throw new UnauthorizedException('Your account is not active. Contact an administrator.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      await this.loginHistoryModel.create({
        userId: user.id,
        organizationId: user.organizationId,
        email,
        status: 'failed',
        failureReason: 'Invalid password',
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
      } as LoginHistory);
      throw new UnauthorizedException('Invalid email or password');
    }

    await user.update({ lastLoginAt: new Date() });
    const tokens = await this.issueTokens(user, meta);

    await this.loginHistoryModel.create({
      userId: user.id,
      organizationId: user.organizationId,
      email,
      status: 'success',
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
    } as LoginHistory);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.formatUserResponse(user),
    };
  }

  async refresh(refreshToken: string, meta: RequestMeta) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    let decoded: { sub: string; sessionId: string; family: string };
    try {
      decoded = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.getRefreshSecret(),
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const tokenHash = this.hashToken(refreshToken);
    const session = await this.sessionModel.findOne({
      where: { id: decoded.sessionId, userId: decoded.sub },
    });

    if (!session || session.refreshTokenHash !== tokenHash || session.revokedAt) {
      // Refresh token reuse detected -> revoke entire token family
      await this.sessionModel.update(
        { revokedAt: new Date() },
        { where: { tokenFamily: decoded.family } },
      );
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (session.expiresAt < new Date()) {
      await session.update({ revokedAt: new Date() });
      throw new UnauthorizedException('Refresh token expired');
    }

    // Rotate: revoke old session and issue a new one in the same family
    await session.update({ revokedAt: new Date(), lastUsedAt: new Date() });

    const user = await this.usersService.findByIdWithAccess(decoded.sub);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('User account is not active');
    }

    const tokens = await this.issueTokens(user, meta, session.tokenFamily);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.formatUserResponse(user),
    };
  }

  async logout(user: AuthenticatedUser, refreshToken?: string) {
    if (user.sessionId) {
      await this.sessionModel.update(
        { revokedAt: new Date() },
        { where: { id: user.sessionId, userId: user.userId } },
      );
    }
    if (refreshToken) {
      await this.sessionModel.update(
        { revokedAt: new Date() },
        { where: { refreshTokenHash: this.hashToken(refreshToken), userId: user.userId } },
      );
    }
    return { loggedOut: true };
  }

  async getMe(userId: string) {
    const user = await this.usersService.findByIdWithAccess(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const employee = await this.employeeModel.findOne({
      where: { userId: user.id, organizationId: user.organizationId },
      attributes: [
        'id',
        'employeeCode',
        'departmentId',
        'designationId',
        'reportingManagerId',
        'workPolicy',
      ],
    });
    return {
      ...this.formatUserResponse(user),
      employee: employee ?? null,
    };
  }

  async uploadAvatar(actor: AuthenticatedUser, file: Express.Multer.File) {
    const user = await this.userModel.findOne({
      where: { id: actor.userId, organizationId: actor.organizationId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'avatars', [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);

    await user.update({ avatarUrl: saved.url, updatedBy: actor.userId });

    const employee = await this.employeeModel.findOne({
      where: { userId: user.id, organizationId: actor.organizationId },
    });
    if (employee) {
      await employee.update({ profilePhotoUrl: saved.url, updatedBy: actor.userId });
    }

    return { avatarUrl: saved.url };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      // Never leak whether email exists
      return {
        message: 'If an account with that email exists, a password reset link has been generated.',
      };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    await this.passwordResetModel.create({
      userId: user.id,
      tokenHash: this.hashToken(rawToken),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
    } as PasswordReset);

    const resetUrl = `${this.getFrontendBaseUrl()}/reset-password?token=${rawToken}`;
    const mailResult = await this.mailService.sendPasswordResetEmail({
      to: user.email,
      resetUrl,
    });

    const isDev = this.configService.get<string>('NODE_ENV') !== 'production';
    this.logger.log(`Password reset requested for ${user.email} (emailSent=${mailResult.sent})`);

    return {
      message: 'If an account with that email exists, a password reset link has been generated.',
      emailSent: mailResult.sent,
      ...(isDev ? { devResetToken: rawToken, resetUrl } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashToken(dto.token);
    const reset = await this.passwordResetModel.findOne({ where: { tokenHash } });

    if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired password reset token');
    }

    const user = await this.userModel.findByPk(reset.userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.sequelize.transaction(async (transaction) => {
      await user.update({ passwordHash, passwordChangedAt: new Date() }, { transaction });
      await reset.update({ usedAt: new Date() }, { transaction });
      await this.sessionModel.update(
        { revokedAt: new Date() },
        { where: { userId: user.id }, transaction },
      );
    });

    return { message: 'Password has been reset successfully. Please sign in.' };
  }

  async changePassword(actor: AuthenticatedUser, dto: ChangePasswordDto) {
    const user = await this.userModel.findOne({
      where: { id: actor.userId, organizationId: actor.organizationId },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await user.update({ passwordHash, passwordChangedAt: new Date(), updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'user',
      entityId: user.id,
      action: 'password_changed',
      summary: `${user.email} changed their account password`,
    });

    return { message: 'Password updated successfully' };
  }

  async inviteUser(actor: AuthenticatedUser, dto: InviteUserDto) {
    const email = dto.email.toLowerCase().trim();
    const existingUser = await this.userModel.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException('A user account with this email already exists');
    }

    let employeeName: string | undefined;
    if (dto.employeeId) {
      const emp = await this.employeeModel.findOne({
        where: { id: dto.employeeId, organizationId: actor.organizationId },
      });
      if (!emp) {
        throw new NotFoundException('Employee not found in this organization');
      }
      if (emp.userId) {
        throw new ConflictException('Employee already has a linked user account');
      }
      employeeName = `${emp.firstName} ${emp.lastName}`.trim();
    }

    let roleId = dto.roleId ?? null;
    if (roleId) {
      const role = await this.roleModel.findOne({
        where: { id: roleId, organizationId: actor.organizationId },
      });
      if (!role) {
        throw new NotFoundException('Role not found in this organization');
      }
      if (role.isSuperAdmin && !actor.isSuperAdmin) {
        throw new BadRequestException('Only Super Admin can invite another Super Admin');
      }
    } else {
      const defaultEmpRole = await this.roleModel.findOne({
        where: { organizationId: actor.organizationId, slug: 'employee' },
      });
      roleId = defaultEmpRole?.id ?? null;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const invitation = await this.invitationModel.create({
      organizationId: actor.organizationId,
      email,
      employeeId: dto.employeeId ?? null,
      roleId,
      tokenHash: this.hashToken(rawToken),
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      status: 'pending',
      invitedBy: actor.userId,
    } as UserInvitation);

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'invitation',
      entityId: invitation.id,
      action: 'created',
      summary: `Invited ${email} to join the workspace`,
    });

    const activationUrl = `${this.getFrontendBaseUrl()}/activate-account?token=${rawToken}`;
    const organization = await this.organizationModel.findByPk(actor.organizationId, {
      attributes: ['id', 'name'],
    });
    const mailResult = await this.mailService.sendInvitationEmail({
      to: email,
      employeeName,
      organizationName: organization?.name,
      activationUrl,
      expiresInHours: 72,
    });

    return {
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      activationUrl,
      emailSent: mailResult.sent,
      ...(mailResult.error ? { emailError: mailResult.error } : {}),
      token: rawToken,
    };
  }

  async listInvitations(organizationId: string) {
    return this.invitationModel.findAll({
      where: { organizationId },
      include: [
        { model: Role, attributes: ['id', 'name', 'slug'] },
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async revokeInvitation(actor: AuthenticatedUser, invitationId: string) {
    const inv = await this.invitationModel.findOne({
      where: { id: invitationId, organizationId: actor.organizationId },
    });
    if (!inv) {
      throw new NotFoundException('Invitation not found');
    }
    await inv.update({ status: 'revoked' });
    return { revoked: true };
  }

  async activateAccount(dto: ActivateAccountDto, meta: RequestMeta) {
    const tokenHash = this.hashToken(dto.token);
    const invitation = await this.invitationModel.findOne({ where: { tokenHash } });

    if (!invitation || invitation.status !== 'pending' || invitation.expiresAt < new Date()) {
      throw new BadRequestException('Invalid or expired invitation token');
    }

    const existingUser = await this.userModel.findOne({ where: { email: invitation.email } });
    if (existingUser) {
      throw new ConflictException('Account already exists for this email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const createdUser = await this.sequelize.transaction(async (transaction) => {
      const user = await this.userModel.create(
        {
          organizationId: invitation.organizationId,
          email: invitation.email,
          passwordHash,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          status: 'active',
          isEmailVerified: true,
          createdBy: invitation.invitedBy,
        } as User,
        { transaction },
      );

      if (invitation.roleId) {
        await this.userRoleModel.create(
          {
            organizationId: invitation.organizationId,
            userId: user.id,
            roleId: invitation.roleId,
            createdBy: invitation.invitedBy,
          } as UserRole,
          { transaction },
        );
      }

      if (invitation.employeeId) {
        await this.employeeModel.update(
          { userId: user.id },
          { where: { id: invitation.employeeId, organizationId: invitation.organizationId }, transaction },
        );
      }

      await invitation.update(
        { status: 'accepted', acceptedAt: new Date() },
        { transaction },
      );

      return user;
    });

    await this.notificationsService.create({
      organizationId: createdUser.organizationId,
      userId: createdUser.id,
      title: 'Welcome to the workspace',
      message: 'Your account has been activated. Explore your dashboard and team directory.',
      type: 'success',
      link: '/dashboard',
    });

    const fullUser = await this.usersService.findByIdWithAccess(createdUser.id);
    const tokens = await this.issueTokens(fullUser!, meta);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: this.formatUserResponse(fullUser!),
    };
  }

  async getActiveSessions(userId: string, organizationId: string) {
    return this.sessionModel.findAll({
      where: { userId, organizationId, revokedAt: null },
      attributes: ['id', 'ipAddress', 'userAgent', 'lastUsedAt', 'expiresAt', 'createdAt'],
      order: [['lastUsedAt', 'DESC']],
    });
  }

  async revokeSession(userId: string, organizationId: string, sessionId: string) {
    const session = await this.sessionModel.findOne({
      where: { id: sessionId, userId, organizationId },
    });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    await session.update({ revokedAt: new Date() });
    return { revoked: true };
  }

  async getLoginHistory(userId: string, organizationId: string) {
    return this.loginHistoryModel.findAll({
      where: { userId, organizationId },
      order: [['createdAt', 'DESC']],
      limit: 30,
    });
  }
}
