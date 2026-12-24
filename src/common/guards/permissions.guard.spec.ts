import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { AuthenticatedUser } from '../interfaces/auth-user.interface';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: Reflector;

  const mockContext = (user?: AuthenticatedUser): ExecutionContext =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new PermissionsGuard(reflector);
  });

  it('allows access when no permissions metadata is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('allows Super Admin regardless of explicit permissions list', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['roles:delete']);
    const superAdmin: AuthenticatedUser = {
      userId: 'u1',
      email: 'admin@example.com',
      organizationId: 'org1',
      roles: ['super_admin'],
      permissions: [],
      isSuperAdmin: true,
    };
    expect(guard.canActivate(mockContext(superAdmin))).toBe(true);
  });

  it('allows user who has all required permissions', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['employees:view', 'employees:create']);
    const hrUser: AuthenticatedUser = {
      userId: 'u2',
      email: 'hr@example.com',
      organizationId: 'org1',
      roles: ['hr_admin'],
      permissions: ['employees:view', 'employees:create', 'departments:view'],
      isSuperAdmin: false,
    };
    expect(guard.canActivate(mockContext(hrUser))).toBe(true);
  });

  it('throws ForbiddenException when user lacks required permissions', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['roles:delete']);
    const empUser: AuthenticatedUser = {
      userId: 'u3',
      email: 'emp@example.com',
      organizationId: 'org1',
      roles: ['employee'],
      permissions: ['dashboard:view'],
      isSuperAdmin: false,
    };
    expect(() => guard.canActivate(mockContext(empUser))).toThrow(ForbiddenException);
  });
});
