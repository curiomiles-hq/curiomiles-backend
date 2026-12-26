import { Router } from 'express';
import type { SupplyOptionController } from '../controllers/supply-option.controller.js';

export function createSupplyOptionRouter(controller: SupplyOptionController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}
