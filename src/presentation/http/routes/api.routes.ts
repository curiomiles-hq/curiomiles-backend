import { Router } from 'express';
import type { StayController } from '../controllers/stay.controller.js';
import type { TransportController } from '../controllers/transport.controller.js';
import { createStayRouter } from './stay.routes.js';
import { createTransportRouter } from './transport.routes.js';

export interface ApiRouterDependencies {
  stayController: StayController;
  transportController: TransportController;
}

export function createApiRouter({
  stayController,
  transportController,
}: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/supply/stays', createStayRouter(stayController));
  router.use('/supply/transports', createTransportRouter(transportController));

  return router;
}
