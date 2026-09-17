import { SetMetadata } from '@nestjs/common';

import { Role } from './auth.types.js';

export const ROLES_KEY = 'resqcity:roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
