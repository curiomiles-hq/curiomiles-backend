import { Router, type RequestHandler } from 'express';
import type { PermissionKey } from '../../../domain/entities/permission-rule.entity.js';
import type { ActivityController } from '../controllers/activity.controller.js';
import type { AuthController } from '../controllers/auth.controller.js';
import type { DepartmentController } from '../controllers/department.controller.js';
import type { DesignationController } from '../controllers/designation.controller.js';
import type { DestinationCategoryController } from '../controllers/destination-category.controller.js';
import type { DestinationController } from '../controllers/destination.controller.js';
import type { GeoImportController } from '../controllers/geo-import.controller.js';
import type { GeoController } from '../controllers/geo.controller.js';
import type { MediaController } from '../controllers/media.controller.js';
import type { PermissionController } from '../controllers/permission.controller.js';
import type { ProductController } from '../controllers/product.controller.js';
import type { StayController } from '../controllers/stay.controller.js';
import type { SupplyOptionController } from '../controllers/supply-option.controller.js';
import type { TransportController } from '../controllers/transport.controller.js';
import type { UserController } from '../controllers/user.controller.js';
import { createActivityRouter } from './activity.routes.js';
import { createDepartmentRouter } from './department.routes.js';
import { createDesignationRouter } from './designation.routes.js';
import { createDestinationCategoryRouter } from './destination-category.routes.js';
import { createDestinationRouter } from './destination.routes.js';
import { createGeoImportRouter } from './geo-import.routes.js';
import { createGeoRouter, type PermissionMiddlewareFactory } from './geo.routes.js';
import { createMediaRouter } from './media.routes.js';
import { createPermissionRouter } from './permission.routes.js';
import { createProductRouter } from './product.routes.js';
import { createStayRouter } from './stay.routes.js';
import { createSupplyOptionRouter } from './supply-option.routes.js';
import { createTransportRouter } from './transport.routes.js';
import { createUserRouter } from './user.routes.js';

export interface ApiRouterDependencies {
  activityController: ActivityController;
  authController: AuthController;
  authMiddleware: RequestHandler;
  departmentController: DepartmentController;
  designationController: DesignationController;
  destinationCategoryController: DestinationCategoryController;
  destinationController: DestinationController;
  geoController: GeoController;
  geoImportController: GeoImportController;
  mediaController: MediaController;
  mediaUploadMiddleware: RequestHandler;
  permissionController: PermissionController;
  productController: ProductController;
  requirePermission: (permission: PermissionKey) => RequestHandler;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
  userController: UserController;
}

export function createApiRouter({
  activityController,
  authController,
  authMiddleware,
  departmentController,
  designationController,
  destinationCategoryController,
  destinationController,
  geoController,
  geoImportController,
  mediaController,
  mediaUploadMiddleware,
  permissionController,
  productController,
  requirePermission,
  stayController,
  supplyOptionController,
  transportController,
  userController,
}: ApiRouterDependencies): Router {
  const router = Router();
  const permission = requirePermission as PermissionMiddlewareFactory;

  // Public login endpoint; everything below requires a Bearer access token.
  router.post('/auth/google', authController.loginWithGoogle);

  router.use(authMiddleware);

  router.get('/auth/me', authController.me);
  router.use('/access/departments', createDepartmentRouter(departmentController));
  router.use('/access/designations', createDesignationRouter(designationController));
  router.use('/access', createPermissionRouter(permissionController));
  router.use('/supply/activities', createActivityRouter(activityController));
  router.use('/supply/options', createSupplyOptionRouter(supplyOptionController));
  router.use('/supply/stays', createStayRouter(stayController));
  router.use('/supply/transports', createTransportRouter(transportController));
  router.use('/geo', createGeoRouter(geoController, permission));
  router.use('/media', createMediaRouter(mediaController, permission, mediaUploadMiddleware));
  router.use('/products', createProductRouter(productController, permission));
  router.use('/destinations', createDestinationRouter(destinationController, permission));
  router.use(
    '/destination-categories',
    createDestinationCategoryRouter(destinationCategoryController, permission),
  );
  router.use('/admin/geo/imports', createGeoImportRouter(geoImportController, permission));
  router.use('/users', createUserRouter(userController));

  return router;
}
