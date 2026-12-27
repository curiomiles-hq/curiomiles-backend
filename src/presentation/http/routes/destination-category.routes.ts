import { Router } from 'express';
import type { DestinationCategoryController } from '../controllers/destination-category.controller.js';
import type { PermissionMiddlewareFactory } from './geo.routes.js';

export function createDestinationCategoryRouter(
  controller: DestinationCategoryController,
  requirePermission: PermissionMiddlewareFactory,
): Router {
  const router = Router();

  router.get('/', requirePermission('destination.read'), controller.list);
  router.post('/', requirePermission('destination.category.manage'), controller.create);
  router.patch('/:id', requirePermission('destination.category.manage'), controller.update);

  return router;
}
