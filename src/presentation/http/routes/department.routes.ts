import { Router } from 'express';
import type { DepartmentController } from '../controllers/department.controller.js';

export function createDepartmentRouter(controller: DepartmentController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
