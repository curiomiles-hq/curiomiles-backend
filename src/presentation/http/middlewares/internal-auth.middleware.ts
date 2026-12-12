import type { Request, RequestHandler } from 'express';

import type {
  InternalPrincipal,
  VerifyInternalAccessTokenUseCase,
} from '../../../application/use-cases/internal-access/auth.use-cases.js';
import {
  AuthenticationError,
  ForbiddenError,
} from '../../../application/errors/application.error.js';
import { hasPermission } from '../../../domain/access-control/permissions.js';

declare module 'express-serve-static-core' {
  interface Request {
    internalPrincipal?: InternalPrincipal;
  }
}

export function createInternalAuthMiddleware(
  verifyToken: VerifyInternalAccessTokenUseCase,
): RequestHandler {
  return async (request, _response, next) => {
    try {
      const header = request.headers.authorization;
      if (!header || !header.startsWith('Bearer ')) {
        throw new AuthenticationError(
          'A Bearer access token is required.',
          'AUTHENTICATION_REQUIRED',
        );
      }

      const token = header.slice('Bearer '.length).trim();
      if (token.length === 0) {
        throw new AuthenticationError(
          'A Bearer access token is required.',
          'AUTHENTICATION_REQUIRED',
        );
      }

      request.internalPrincipal = await verifyToken.execute(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getInternalPrincipal(request: Request): InternalPrincipal {
  if (!request.internalPrincipal) {
    throw new AuthenticationError('Authentication is required.', 'AUTHENTICATION_REQUIRED');
  }
  return request.internalPrincipal;
}

export function requirePermission(permission: string): RequestHandler {
  return (request, _response, next) => {
    try {
      const principal = getInternalPrincipal(request);

      if (!hasPermission(principal.permissions, permission)) {
        throw new ForbiddenError(`Permission "${permission}" is required.`, 'ACCESS_DENIED');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
