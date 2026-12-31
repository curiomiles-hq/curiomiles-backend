import { Router } from 'express';
import type { ProductController } from '../controllers/product.controller.js';
import type { PermissionMiddlewareFactory } from './geo.routes.js';

export function createProductRouter(
  controller: ProductController,
  requirePermission: PermissionMiddlewareFactory,
): Router {
  const router = Router();
  const canManageProducts = requirePermission('product.manage');

  router.get('/audiences', canManageProducts, controller.listAudiences);
  router.post('/audiences', canManageProducts, controller.createAudience);
  router.get('/themes', canManageProducts, controller.listThemes);
  router.post('/themes', canManageProducts, controller.createTheme);

  router.get('/', canManageProducts, controller.list);
  router.post('/', canManageProducts, controller.create);
  router.get('/:id', canManageProducts, controller.get);
  router.patch('/:id', canManageProducts, controller.update);
  router.put('/:id/packages', canManageProducts, controller.updatePackages);
  router.put('/:id/itinerary', canManageProducts, controller.updateItinerary);
  router.put(
    '/:id/inclusion-exclusion-faq',
    canManageProducts,
    controller.updateInclusionExclusionFaq,
  );
  router.put('/:id/media', canManageProducts, controller.updateMedia);
  router.get('/:id/publishing-checks', canManageProducts, controller.getPublishingChecks);
  router.post('/:id/save-draft', canManageProducts, controller.saveDraft);
  router.post('/:id/publish', canManageProducts, controller.publish);

  return router;
}
