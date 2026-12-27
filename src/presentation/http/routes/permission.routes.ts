import { Router } from 'express';
import type { PermissionController } from '../controllers/permission.controller.js';

export function createPermissionRouter(controller: PermissionController): Router {
  const router = Router();

  router.get('/permissions', controller.getSettings);
  router.put('/permissions', controller.setRule);
  router.get('/users/:userId/permissions', controller.getUserPermissions);

  return router;
}
