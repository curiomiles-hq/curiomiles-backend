import { Router } from 'express';
import type { GeoImportController } from '../controllers/geo-import.controller.js';
import type { PermissionMiddlewareFactory } from './geo.routes.js';

export function createGeoImportRouter(
  controller: GeoImportController,
  requirePermission: PermissionMiddlewareFactory,
): Router {
  const router = Router();
  const manage = requirePermission('destination.import.manage');

  router.post('/validate', manage, controller.validate);
  router.post('/', manage, controller.start);
  router.get('/', manage, controller.list);
  router.get('/:id', manage, controller.detail);
  router.post('/:id/retry', manage, controller.retry);

  return router;
}
