import type { Request, Response } from 'express';

import type {
  ChangeInternalPasswordUseCase,
  GetCurrentInternalUserUseCase,
  LoginInternalUserUseCase,
  LoginWithGoogleUseCase,
} from '../../../application/use-cases/internal-access/auth.use-cases.js';
import { getInternalPrincipal } from '../middlewares/internal-auth.middleware.js';
import {
  changeInternalPasswordSchema,
  loginInternalUserSchema,
  loginWithGoogleSchema,
} from '../schemas/internal-access.schemas.js';

export class InternalAuthController {
  constructor(
    private readonly loginUser: LoginInternalUserUseCase,
    private readonly getCurrentUser: GetCurrentInternalUserUseCase,
    private readonly changePasswordUseCase: ChangeInternalPasswordUseCase,
    private readonly loginWithGoogleUseCase: LoginWithGoogleUseCase,
  ) {}

  login = async (request: Request, response: Response): Promise<void> => {
    const input = loginInternalUserSchema.parse(request.body);
    const session = await this.loginUser.execute(input);

    response.status(200).json({ data: session });
  };

  loginWithGoogle = async (request: Request, response: Response): Promise<void> => {
    const input = loginWithGoogleSchema.parse(request.body);
    const session = await this.loginWithGoogleUseCase.execute(input);

    response.status(200).json({ data: session });
  };

  me = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const profile = await this.getCurrentUser.execute(principal.userId);

    response.status(200).json({ data: profile });
  };

  changePassword = async (request: Request, response: Response): Promise<void> => {
    const principal = getInternalPrincipal(request);
    const input = changeInternalPasswordSchema.parse(request.body);

    await this.changePasswordUseCase.execute(principal.userId, input);

    response.status(204).send();
  };
}
