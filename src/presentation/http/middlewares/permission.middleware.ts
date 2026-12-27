import type { RequestHandler } from 'express';
import type { CheckPermissionUseCase } from '../../../application/use-cases/auth/check-permission.use-case.js';
import type { PermissionKey } from '../../../domain/entities/permission-rule.entity.js';
import { getAuthenticatedUserId } from './auth.middleware.js';

export function createPermissionMiddleware(
  checkPermission: CheckPermissionUseCase,
  permission: PermissionKey,
): RequestHandler {
  return async (request, _response, next) => {
    try {
      const userId = getAuthenticatedUserId(request);
      await checkPermission.execute(userId, permission);
      next();
    } catch (error) {
      next(error);
    }
  };
}
