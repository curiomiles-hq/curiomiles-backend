import { Router } from 'express';
import type { ActivityController } from '../controllers/activity.controller.js';

export function createActivityRouter(controller: ActivityController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);

  return router;
}
