import { Router, type RequestHandler } from 'express';
import type { GeoController } from '../controllers/geo.controller.js';
import type { PermissionKey } from '../../../domain/entities/permission-rule.entity.js';

export type PermissionMiddlewareFactory = (permission: PermissionKey) => RequestHandler;

export function createGeoRouter(
  controller: GeoController,
  requirePermission: PermissionMiddlewareFactory,
): Router {
  const router = Router();
  const read = requirePermission('destination.read');

  router.get('/search', read, controller.search);
  router.get('/search/suggestions', read, controller.suggest);
  router.get('/search/nearby', read, controller.nearby);
  router.get('/places', read, controller.list);
  router.get('/places/:id', read, controller.detail);
  router.get('/places/:id/children', read, controller.children);
  router.get('/places/:id/ancestors', read, controller.ancestors);
  router.get('/places/:id/relations', read, controller.relations);
  router.get('/places/:id/names', read, controller.names);
  router.get('/countries', read, controller.countries);
  router.get('/countries/:id', read, controller.countryDetail);
  router.get('/countries/:id/administrative-areas', read, controller.countryAreas);
  router.get('/administrative-areas/:id/children', read, controller.adminChildren);
  router.get('/feature-classes', read, controller.featureClasses);
  router.get('/feature-codes', read, controller.featureCodes);

  return router;
}
