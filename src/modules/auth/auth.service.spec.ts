import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const makeService = (overrides: Record<string, unknown> = {}) => {
    const usersService = {
      findByEmail: jest.fn(),
      findByIdWithAccess: jest.fn(),
      ...(overrides.usersService as Record<string, unknown>),
    };
    const jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
      verifyAsync: jest.fn(),
      ...(overrides.jwtService as Record<string, unknown>),
    };
    const configService = {
      get: jest.fn((k: string, def?: string) => {
        if (overrides.config && k in (overrides.config as Record<string, string>)) {
          return (overrides.config as Record<string, string>)[k];
        }
        return def ?? 'test-secret';
      }),
    };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const activityLogsService = { log: jest.fn() };
    const notificationsService = { create: jest.fn() };
    const mailService = {
      sendInvitationEmail: jest.fn().mockResolvedValue({ sent: true }),
      sendPasswordResetEmail: jest.fn().mockResolvedValue({ sent: true }),
      ...(overrides.mailService as Record<string, unknown>),
    };
    const uploadsService = {
      saveFile: jest.fn().mockReturnValue({ url: '/uploads/org1/avatars/avatar.png' }),
      ...(overrides.uploadsService as Record<string, unknown>),
    };
    const modelStub = () => ({
      findOne: jest.fn(),
      findByPk: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      update: jest.fn(),
    });

    return new AuthService(
      usersService as never,
      jwtService as never,
      configService as never,
      sequelize as never,
      activityLogsService as never,
      notificationsService as never,
      mailService as never,
      uploadsService as never,
      (overrides.organizationModel ?? modelStub()) as never,
      (overrides.userModel ?? modelStub()) as never,
      (overrides.roleModel ?? modelStub()) as never,
      modelStub() as never,
      (overrides.employeeModel ?? modelStub()) as never,
      (overrides.sessionModel ?? modelStub()) as never,
      (overrides.loginHistoryModel ?? modelStub()) as never,
      (overrides.invitationModel ?? modelStub()) as never,
      (overrides.passwordResetModel ?? modelStub()) as never,
    );
  };

  it('rejects login when password is invalid and records failed login history', async () => {
    const hash = await bcrypt.hash('Correct@123', 10);
    const loginHistoryModel = { create: jest.fn() };
    const service = makeService({
      usersService: {
        findByEmail: jest.fn().mockResolvedValue({
          id: 'u1',
          organizationId: 'org1',
          email: 'user@example.com',
          status: 'active',
          passwordHash: hash,
          roles: [],
        }),
      },
      loginHistoryModel,
    });

    await expect(
      service.login({ email: 'user@example.com', password: 'WrongPassword!' }, { ipAddress: '127.0.0.1' }),
    ).rejects.toThrow(UnauthorizedException);

    expect(loginHistoryModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'user@example.com', status: 'failed' }),
    );
  });

  it('revokes token family if refresh token reuse is detected', async () => {
    const sessionModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'sess-1',
        tokenFamily: 'fam-1',
        refreshTokenHash: 'different-hash',
        revokedAt: new Date(),
      }),
      update: jest.fn(),
    };
    const service = makeService({
      jwtService: {
        verifyAsync: jest.fn().mockResolvedValue({
          sub: 'u1',
          sessionId: 'sess-1',
          family: 'fam-1',
        }),
      },
      sessionModel,
    });

    await expect(service.refresh('reused-token', {})).rejects.toThrow(UnauthorizedException);
    expect(sessionModel.update).toHaveBeenCalledWith(
      expect.objectContaining({ revokedAt: expect.any(Date) }),
      expect.objectContaining({ where: { tokenFamily: 'fam-1' } }),
    );
  });

  it('sends invitation email using FRONTEND_URL and returns activationUrl + emailSent', async () => {
    const mailService = {
      sendInvitationEmail: jest.fn().mockResolvedValue({ sent: true }),
    };
    const organizationModel = {
      findByPk: jest.fn().mockResolvedValue({ id: 'org1', name: 'Altezza Workspace' }),
    };
    const employeeModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'emp1',
        firstName: 'Jane',
        lastName: 'Doe',
        userId: null,
      }),
    };
    const roleModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'role-emp', slug: 'employee', isSuperAdmin: false }),
    };
    const invitationModel = {
      create: jest.fn().mockResolvedValue({
        id: 'inv1',
        email: 'jane@example.com',
        status: 'pending',
        expiresAt: new Date(),
      }),
    };

    const service = makeService({
      config: { FRONTEND_URL: 'https://erp.example.com/' },
      mailService,
      organizationModel,
      employeeModel,
      roleModel,
      invitationModel,
    });

    const result = await service.inviteUser(
      { userId: 'u1', organizationId: 'org1', isSuperAdmin: true } as never,
      { email: 'jane@example.com', employeeId: 'emp1' },
    );

    expect(result).toEqual(expect.objectContaining({ emailSent: true }));
    expect(result.activationUrl).toMatch(/^https:\/\/erp\.example\.com\/activate-account\?token=/);
    expect(mailService.sendInvitationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'jane@example.com',
        employeeName: 'Jane Doe',
        organizationName: 'Altezza Workspace',
        activationUrl: result.activationUrl,
        expiresInHours: 72,
      }),
    );
  });

  it('sends password reset email using FRONTEND_URL in forgotPassword', async () => {
    const mailService = {
      sendPasswordResetEmail: jest.fn().mockResolvedValue({ sent: true }),
    };
    const passwordResetModel = { create: jest.fn().mockResolvedValue({}) };
    const service = makeService({
      config: { FRONTEND_URL: 'https://erp.example.com', NODE_ENV: 'production' },
      usersService: {
        findByEmail: jest.fn().mockResolvedValue({ id: 'u1', email: 'jane@example.com' }),
      },
      mailService,
      passwordResetModel,
    });

    const result = await service.forgotPassword({ email: 'jane@example.com' });

    expect(result).toEqual(expect.objectContaining({ emailSent: true }));
    expect(mailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'jane@example.com',
        resetUrl: expect.stringMatching(/^https:\/\/erp\.example\.com\/reset-password\?token=/),
      }),
    );
  });

  it('uploads user avatar and syncs employee.profilePhotoUrl when linked', async () => {
    const userUpdate = jest.fn().mockResolvedValue(undefined);
    const empUpdate = jest.fn().mockResolvedValue(undefined);
    const uploadsService = {
      saveFile: jest.fn().mockReturnValue({ url: '/uploads/org1/avatars/test.webp' }),
    };

    const service = makeService({
      uploadsService,
      userModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'u1', organizationId: 'org1', update: userUpdate }),
      },
      employeeModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'emp1', userId: 'u1', update: empUpdate }),
      },
    });

    const fakeFile = {
      originalname: 'photo.webp',
      mimetype: 'image/webp',
      size: 1024,
      buffer: Buffer.from('img'),
    } as Express.Multer.File;

    const result = await service.uploadAvatar(
      { userId: 'u1', organizationId: 'org1' } as never,
      fakeFile,
    );

    expect(result).toEqual({ avatarUrl: '/uploads/org1/avatars/test.webp' });
    expect(uploadsService.saveFile).toHaveBeenCalledWith(fakeFile, 'org1', 'avatars', [
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
    expect(userUpdate).toHaveBeenCalledWith({
      avatarUrl: '/uploads/org1/avatars/test.webp',
      updatedBy: 'u1',
    });
    expect(empUpdate).toHaveBeenCalledWith({
      profilePhotoUrl: '/uploads/org1/avatars/test.webp',
      updatedBy: 'u1',
    });
  });
});
