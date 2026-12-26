import { Router } from 'express';
import type { ActivityController } from '../controllers/activity.controller.js';
import type { StayController } from '../controllers/stay.controller.js';
import type { SupplyOptionController } from '../controllers/supply-option.controller.js';
import type { TransportController } from '../controllers/transport.controller.js';
import { createActivityRouter } from './activity.routes.js';
import { createStayRouter } from './stay.routes.js';
import { createSupplyOptionRouter } from './supply-option.routes.js';
import { createTransportRouter } from './transport.routes.js';

export interface ApiRouterDependencies {
  activityController: ActivityController;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
}

export function createApiRouter({
  activityController,
  stayController,
  supplyOptionController,
  transportController,
}: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/supply/activities', createActivityRouter(activityController));
  router.use('/supply/options', createSupplyOptionRouter(supplyOptionController));
  router.use('/supply/stays', createStayRouter(stayController));
  router.use('/supply/transports', createTransportRouter(transportController));

  return router;
}
