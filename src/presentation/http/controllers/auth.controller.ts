import type { RequestHandler } from 'express';
import type { GetCurrentSessionUseCase } from '../../../application/use-cases/auth/get-current-session.use-case.js';
import type { LoginWithGoogleUseCase } from '../../../application/use-cases/auth/login-with-google.use-case.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import { loginWithGoogleBodySchema } from '../schemas/auth.schemas.js';

export class AuthController {
  constructor(
    private readonly loginWithGoogleUseCase: LoginWithGoogleUseCase,
    private readonly getCurrentSessionUseCase: GetCurrentSessionUseCase,
  ) {}

  loginWithGoogle: RequestHandler = async (request, response) => {
    const input = loginWithGoogleBodySchema.parse(request.body);
    const session = await this.loginWithGoogleUseCase.execute(input);
    response.status(200).json({ data: session });
  };

  me: RequestHandler = async (request, response) => {
    const userId = getAuthenticatedUserId(request);
    const profile = await this.getCurrentSessionUseCase.execute(userId);
    response.status(200).json({ data: profile });
  };
}
