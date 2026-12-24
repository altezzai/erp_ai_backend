import { AuthenticatedUser } from './auth-user.interface';

export type RequestUser = AuthenticatedUser & {
  employeeId?: string | null;
};
