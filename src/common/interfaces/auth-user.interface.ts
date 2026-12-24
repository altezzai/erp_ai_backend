export interface AuthenticatedUser {
  userId: string;
  email: string;
  organizationId: string;
  roles: string[];
  permissions: string[];
  isSuperAdmin: boolean;
  sessionId?: string;
}
