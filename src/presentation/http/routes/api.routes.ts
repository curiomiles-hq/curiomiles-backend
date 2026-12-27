import { Router } from 'express';
import type { ActivityController } from '../controllers/activity.controller.js';
import type { StayController } from '../controllers/stay.controller.js';
import type { SupplyOptionController } from '../controllers/supply-option.controller.js';
import type { TransportController } from '../controllers/transport.controller.js';
import type { UserController } from '../controllers/user.controller.js';
import { createActivityRouter } from './activity.routes.js';
import { createStayRouter } from './stay.routes.js';
import { createSupplyOptionRouter } from './supply-option.routes.js';
import { createTransportRouter } from './transport.routes.js';
import { createUserRouter } from './user.routes.js';

export interface ApiRouterDependencies {
  activityController: ActivityController;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
  userController: UserController;
}

export function createApiRouter({
  activityController,
  stayController,
  supplyOptionController,
  transportController,
  userController,
}: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/supply/activities', createActivityRouter(activityController));
  router.use('/supply/options', createSupplyOptionRouter(supplyOptionController));
  router.use('/supply/stays', createStayRouter(stayController));
  router.use('/supply/transports', createTransportRouter(transportController));
  router.use('/users', createUserRouter(userController));

  return router;
}
