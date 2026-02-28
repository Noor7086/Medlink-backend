import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restrict route to users with one of the given roles.
 * Use with JwtAuthGuard so that only JWT user's role is checked.
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
