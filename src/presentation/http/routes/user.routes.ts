import { Router } from 'express';
import type { UserController } from '../controllers/user.controller.js';

export function createUserRouter(controller: UserController): Router {
  const router = Router();

  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);

  return router;
}
