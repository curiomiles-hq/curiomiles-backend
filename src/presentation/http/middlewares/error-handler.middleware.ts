import type { ErrorRequestHandler } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';
import {
  AuthenticationError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../../application/errors/application.error.js';
import { DomainError } from '../../../domain/errors/domain.error.js';

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error, _request, response, next) => {
    // Delegate to Express' default handler if the response already started.
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof ZodError) {
      const body: ErrorBody = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The request payload is invalid.',
          details: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      };

      response.status(400).json(body);
      return;
    }

    if (error instanceof DomainError || error instanceof ValidationError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(400).json(body);
      return;
    }

    if (error instanceof NotFoundError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(404).json(body);
      return;
    }

    if (error instanceof AuthenticationError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(401).json(body);
      return;
    }

    if (error instanceof ForbiddenError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(403).json(body);
      return;
    }

    if (error instanceof ServiceUnavailableError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(503).json(body);
      return;
    }

    if (error instanceof ConflictError) {
      const body: ErrorBody = {
        error: { code: error.code, message: error.message },
      };

      response.status(409).json(body);
      return;
    }

    logger.error({ err: error }, 'Unhandled request error');
    response.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred.',
      },
    } satisfies ErrorBody);
  };
}
