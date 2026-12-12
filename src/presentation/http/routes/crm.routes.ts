import { Router } from 'express';

import type { CrmLeadIntakeController } from '../controllers/crm.controller.js';

export function createCrmRouter(controller: CrmLeadIntakeController): Router {
  const router = Router();

  router.post('/leads', controller.create);

  return router;
}
