import { Router } from 'express';

import type { DestinationController } from '../controllers/destination.controller.js';

export function createDestinationRouter(controller: DestinationController): Router {
  const router = Router();

  router.post('/', controller.create);
  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.delete);

  return router;
}
