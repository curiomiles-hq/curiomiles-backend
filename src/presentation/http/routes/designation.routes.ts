import { Router } from 'express';
import type { DesignationController } from '../controllers/designation.controller.js';

export function createDesignationRouter(controller: DesignationController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
