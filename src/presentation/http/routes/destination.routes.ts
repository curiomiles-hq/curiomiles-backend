import { Router } from 'express';
import type { DestinationController } from '../controllers/destination.controller.js';
import type { PermissionMiddlewareFactory } from './geo.routes.js';

export function createDestinationRouter(
  controller: DestinationController,
  requirePermission: PermissionMiddlewareFactory,
): Router {
  const router = Router();

  router.get('/overview', requirePermission('destination.read'), controller.overviewHandler);
  router.get('/search', requirePermission('destination.read'), controller.search);
  router.get('/', requirePermission('destination.read'), controller.list);
  router.post('/', requirePermission('destination.create'), controller.create);
  router.get('/:id', requirePermission('destination.read'), controller.detail);
  router.patch('/:id', requirePermission('destination.update'), controller.update);
  router.post(
    '/:id/submit-review',
    requirePermission('destination.update'),
    controller.submitReview,
  );
  router.post('/:id/verify', requirePermission('destination.verify'), controller.verify);
  router.post('/:id/publish', requirePermission('destination.publish'), controller.publish);
  router.post('/:id/archive', requirePermission('destination.archive'), controller.archive);

  return router;
}
