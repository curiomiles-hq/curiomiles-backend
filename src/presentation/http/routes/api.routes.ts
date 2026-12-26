import { Router } from 'express';
import type { ActivityController } from '../controllers/activity.controller.js';
import type { StayController } from '../controllers/stay.controller.js';
import type { TransportController } from '../controllers/transport.controller.js';
import { createActivityRouter } from './activity.routes.js';
import { createStayRouter } from './stay.routes.js';
import { createTransportRouter } from './transport.routes.js';

export interface ApiRouterDependencies {
  activityController: ActivityController;
  stayController: StayController;
  transportController: TransportController;
}

export function createApiRouter({
  activityController,
  stayController,
  transportController,
}: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/supply/activities', createActivityRouter(activityController));
  router.use('/supply/stays', createStayRouter(stayController));
  router.use('/supply/transports', createTransportRouter(transportController));

  return router;
}
