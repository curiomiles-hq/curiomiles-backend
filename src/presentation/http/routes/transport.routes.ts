import { Router } from 'express';
import type { TransportController } from '../controllers/transport.controller.js';

export function createTransportRouter(controller: TransportController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);

  return router;
}
