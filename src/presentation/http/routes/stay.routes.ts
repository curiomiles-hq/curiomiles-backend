import { Router } from 'express';
import type { StayController } from '../controllers/stay.controller.js';

export function createStayRouter(controller: StayController): Router {
  const router = Router();

  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/options', controller.listOptions);
  router.post('/amenities', controller.createAmenity);
  router.patch('/:id', controller.update);

  return router;
}
