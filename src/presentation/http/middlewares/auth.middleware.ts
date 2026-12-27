import type { Request, RequestHandler } from 'express';

import type { VerifyAccessTokenUseCase } from '../../../application/use-cases/auth/verify-access-token.use-case.js';
import { AuthenticationError } from '../../../application/errors/application.error.js';

declare module 'express-serve-static-core' {
  interface Request {
    authUserId?: string;
  }
}

export function createAuthMiddleware(verifyToken: VerifyAccessTokenUseCase): RequestHandler {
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

      const { userId } = await verifyToken.execute(token);
      request.authUserId = userId;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function getAuthenticatedUserId(request: Request): string {
  if (!request.authUserId) {
    throw new AuthenticationError('Authentication is required.', 'AUTHENTICATION_REQUIRED');
  }
  return request.authUserId;
}
