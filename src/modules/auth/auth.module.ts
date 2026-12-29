import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { SequelizeModule } from '@nestjs/sequelize';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { User } from '../users/models/user.model';
import { Organization } from '../organizations/models/organization.model';
import { Role } from '../roles/models/role.model';
import { UserRole } from '../roles/models/user-role.model';
import { Employee } from '../employees/models/employee.model';
import { UserSession } from './models/user-session.model';
import { LoginHistory } from './models/login-history.model';
import { UserInvitation } from './models/user-invitation.model';
import { PasswordReset } from './models/password-reset.model';
import { UsersModule } from '../users/users.module';
import { MailModule } from '../mail/mail.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    UsersModule,
    MailModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_ACCESS_SECRET', 'dev_access_secret_change_me'),
        signOptions: {
          expiresIn: configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m'),
        },
      }),
    }),
    SequelizeModule.forFeature([
      Organization,
      User,
      Role,
      UserRole,
      Employee,
      UserSession,
      LoginHistory,
      UserInvitation,
      PasswordReset,
    ]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
