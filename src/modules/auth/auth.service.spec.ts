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
      get: jest.fn((_k: string, def?: string) => def ?? 'test-secret'),
    };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const activityLogsService = { log: jest.fn() };
    const notificationsService = { create: jest.fn() };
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
      modelStub() as never,
      modelStub() as never,
      modelStub() as never,
      modelStub() as never,
      (overrides.sessionModel ?? modelStub()) as never,
      (overrides.loginHistoryModel ?? modelStub()) as never,
      modelStub() as never,
      modelStub() as never,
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
});
