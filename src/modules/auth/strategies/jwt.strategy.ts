import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';
import { AuthenticatedUser } from '../../../common/interfaces/auth-user.interface';

export interface JwtPayload {
  sub: string;
  email: string;
  organizationId: string;
  sessionId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.usersService.findByIdWithAccess(payload.sub);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('User account is inactive or no longer exists');
    }
    if (user.organization && user.organization.status !== 'active') {
      throw new UnauthorizedException('Organization is inactive');
    }

    const roles = (user.roles ?? []).filter((r) => r.status === 'active');
    const isSuperAdmin = roles.some((r) => r.isSuperAdmin);
    const permissionSet = new Set<string>();
    for (const role of roles) {
      for (const perm of role.permissions ?? []) {
        permissionSet.add(perm.key);
      }
    }

    return {
      userId: user.id,
      email: user.email,
      organizationId: user.organizationId,
      roles: roles.map((r) => r.slug),
      permissions: Array.from(permissionSet),
      isSuperAdmin,
      sessionId: payload.sessionId,
    };
  }
}
