export enum Role {
  ADMIN = 'ADMIN',
  CITIZEN = 'CITIZEN',
  OPERATOR = 'OPERATOR',
  RESOURCE_MANAGER = 'RESOURCE_MANAGER',
}

export type StaffRole = Role.ADMIN | Role.OPERATOR;

export const STAFF_ROLES: readonly StaffRole[] = [
  Role.ADMIN,
  Role.OPERATOR,
] as const;

export function isStaffRole(role: Role): role is StaffRole {
  return role === Role.ADMIN || role === Role.OPERATOR;
}

export interface AuthUserRecord {
  userId: number;
  username: string;
  email: string | null;
  displayName: string | null;
  roleCode: string;
  statusCode: string;
  passwordHash: string | null;
  tokenVersion?: number;
}

export interface AuthenticatedActor {
  userId: number;
  username: string;
  email: string | null;
  displayName: string | null;
  role: Role;
}

export interface AuthenticatedRequest {
  headers: { authorization?: string | string[] };
  correlationId?: string;
  ip?: string;
  user?: AuthenticatedActor;
}

export interface LoginInput {
  password: string;
  username: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  tokenType: 'Bearer';
  user: AuthenticatedActor;
}

export interface VerifiedToken {
  expiresAt: number;
  issuedAt: number;
  tokenVersion: number;
  userId: number;
}

export function toRole(value: string): Role | null {
  return Object.values(Role).includes(value as Role) ? (value as Role) : null;
}
