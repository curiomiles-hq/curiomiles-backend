import { Router } from 'express';
import type { StayController } from '../controllers/stay.controller.js';
import { createStayRouter } from './stay.routes.js';

export interface ApiRouterDependencies {
  stayController: StayController;
}

export function createApiRouter({ stayController }: ApiRouterDependencies): Router {
  const router = Router();

  router.use('/supply/stays', createStayRouter(stayController));

  return router;
}
