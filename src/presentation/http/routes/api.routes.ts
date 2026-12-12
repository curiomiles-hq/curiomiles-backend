import { Router } from 'express';
import type { UserController } from '../controllers/user.controller.js';
import { createUserRouter } from './user.routes.js';

export function createApiRouter(userController: UserController): Router {
  const router = Router();

  router.use('/users', createUserRouter(userController));

  return router;
}
