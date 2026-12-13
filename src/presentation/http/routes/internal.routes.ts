import { Router, type RequestHandler } from 'express';

import { PERMISSIONS } from '../../../domain/access-control/permissions.js';
import type { CrmInternalController } from '../controllers/crm.controller.js';
import type { InternalAuthController } from '../controllers/internal-auth.controller.js';
import type {
  DepartmentController,
  DesignationController,
} from '../controllers/internal-org.controller.js';
import type {
  InternalGroupController,
  InternalRoleController,
} from '../controllers/internal-policy.controller.js';
import type { InternalUserController } from '../controllers/internal-user.controller.js';
import type { ServiceInventoryController } from '../controllers/service-inventory.controller.js';
import type { TripController } from '../controllers/trip.controller.js';
import type { TripDepartureController } from '../controllers/trip-departure.controller.js';
import { requirePermission } from '../middlewares/internal-auth.middleware.js';

export interface InternalAccessControllers {
  auth: InternalAuthController;
  users: InternalUserController;
  departments: DepartmentController;
  designations: DesignationController;
  roles: InternalRoleController;
  groups: InternalGroupController;
  crm: CrmInternalController;
  trips: TripController;
  departures: TripDepartureController;
  serviceInventory: ServiceInventoryController;
}

export function createInternalRouter(
  controllers: InternalAccessControllers,
  authenticate: RequestHandler,
): Router {
  const router = Router();

  // Public login methods; everything below requires a valid access token.
  router.post('/auth/login', controllers.auth.login);
  router.post('/auth/google', controllers.auth.loginWithGoogle);

  router.use(authenticate);

  router.get('/auth/me', controllers.auth.me);
  router.post('/auth/change-password', controllers.auth.changePassword);

  router.get(
    '/permissions',
    requirePermission(PERMISSIONS.ROLES_READ),
    controllers.roles.permissions,
  );

  router.get('/users', requirePermission(PERMISSIONS.USERS_READ), controllers.users.list);
  router.post('/users', requirePermission(PERMISSIONS.USERS_MANAGE), controllers.users.create);
  router.get('/users/:id', requirePermission(PERMISSIONS.USERS_READ), controllers.users.getById);
  router.patch('/users/:id', requirePermission(PERMISSIONS.USERS_MANAGE), controllers.users.update);
  router.post(
    '/users/:id/reset-password',
    requirePermission(PERMISSIONS.USERS_MANAGE),
    controllers.users.resetPassword,
  );
  router.delete(
    '/users/:id',
    requirePermission(PERMISSIONS.USERS_MANAGE),
    controllers.users.deactivate,
  );

  router.get(
    '/departments',
    requirePermission(PERMISSIONS.DEPARTMENTS_READ),
    controllers.departments.list,
  );
  router.post(
    '/departments',
    requirePermission(PERMISSIONS.DEPARTMENTS_MANAGE),
    controllers.departments.create,
  );
  router.get(
    '/departments/:id',
    requirePermission(PERMISSIONS.DEPARTMENTS_READ),
    controllers.departments.getById,
  );
  router.patch(
    '/departments/:id',
    requirePermission(PERMISSIONS.DEPARTMENTS_MANAGE),
    controllers.departments.update,
  );
  router.delete(
    '/departments/:id',
    requirePermission(PERMISSIONS.DEPARTMENTS_MANAGE),
    controllers.departments.deactivate,
  );

  router.get(
    '/designations',
    requirePermission(PERMISSIONS.DESIGNATIONS_READ),
    controllers.designations.list,
  );
  router.post(
    '/designations',
    requirePermission(PERMISSIONS.DESIGNATIONS_MANAGE),
    controllers.designations.create,
  );
  router.get(
    '/designations/:id',
    requirePermission(PERMISSIONS.DESIGNATIONS_READ),
    controllers.designations.getById,
  );
  router.patch(
    '/designations/:id',
    requirePermission(PERMISSIONS.DESIGNATIONS_MANAGE),
    controllers.designations.update,
  );
  router.delete(
    '/designations/:id',
    requirePermission(PERMISSIONS.DESIGNATIONS_MANAGE),
    controllers.designations.deactivate,
  );

  router.get('/roles', requirePermission(PERMISSIONS.ROLES_READ), controllers.roles.list);
  router.post('/roles', requirePermission(PERMISSIONS.ROLES_MANAGE), controllers.roles.create);
  router.get('/roles/:id', requirePermission(PERMISSIONS.ROLES_READ), controllers.roles.getById);
  router.patch('/roles/:id', requirePermission(PERMISSIONS.ROLES_MANAGE), controllers.roles.update);
  router.delete(
    '/roles/:id',
    requirePermission(PERMISSIONS.ROLES_MANAGE),
    controllers.roles.deactivate,
  );

  router.get('/groups', requirePermission(PERMISSIONS.GROUPS_READ), controllers.groups.list);
  router.post('/groups', requirePermission(PERMISSIONS.GROUPS_MANAGE), controllers.groups.create);
  router.get('/groups/:id', requirePermission(PERMISSIONS.GROUPS_READ), controllers.groups.getById);
  router.patch(
    '/groups/:id',
    requirePermission(PERMISSIONS.GROUPS_MANAGE),
    controllers.groups.update,
  );
  router.delete(
    '/groups/:id',
    requirePermission(PERMISSIONS.GROUPS_MANAGE),
    controllers.groups.deactivate,
  );

  router.get('/crm/leads', requirePermission(PERMISSIONS.CRM_READ), controllers.crm.listLeads);
  router.get(
    '/crm/sales-performance',
    requirePermission(PERMISSIONS.CRM_READ),
    controllers.crm.getSalesPerformance,
  );
  router.get(
    '/crm/leads/utm-options',
    requirePermission(PERMISSIONS.CRM_READ),
    controllers.crm.listLeadUtmOptions,
  );
  router.get(
    '/crm/assignees',
    requirePermission(PERMISSIONS.CRM_READ),
    controllers.crm.listAssignees,
  );
  router.get('/crm/leads/:id', requirePermission(PERMISSIONS.CRM_READ), controllers.crm.getLead);
  router.patch(
    '/crm/leads/:id',
    requirePermission(PERMISSIONS.CRM_MANAGE),
    controllers.crm.updateLead,
  );
  router.post(
    '/crm/leads/:id/activities',
    requirePermission(PERMISSIONS.CRM_MANAGE),
    controllers.crm.addActivity,
  );
  router.post(
    '/crm/leads/:id/notes',
    requirePermission(PERMISSIONS.CRM_MANAGE),
    controllers.crm.addNote,
  );
  router.post(
    '/crm/leads/:id/bookings',
    requirePermission(PERMISSIONS.CRM_MANAGE),
    controllers.crm.addBooking,
  );
  router.get(
    '/crm/opportunities',
    requirePermission(PERMISSIONS.CRM_READ),
    controllers.crm.listOpportunities,
  );
  router.post(
    '/crm/opportunities',
    requirePermission(PERMISSIONS.CRM_MANAGE),
    controllers.crm.createOpportunity,
  );

  router.get('/trips', requirePermission(PERMISSIONS.TRIPS_READ), controllers.trips.list);
  router.get('/trips/:id', requirePermission(PERMISSIONS.TRIPS_READ), controllers.trips.getById);
  router.post('/trips', requirePermission(PERMISSIONS.TRIPS_MANAGE), controllers.trips.create);
  router.patch('/trips/:id', requirePermission(PERMISSIONS.TRIPS_MANAGE), controllers.trips.update);

  router.get(
    '/trips/:tripId/costing',
    requirePermission(PERMISSIONS.TRIPS_READ),
    controllers.departures.getCosting,
  );
  router.put(
    '/trips/:tripId/costing',
    requirePermission(PERMISSIONS.TRIPS_MANAGE),
    controllers.departures.updateCosting,
  );
  router.get(
    '/trips/:tripId/departures',
    requirePermission(PERMISSIONS.TRIPS_READ),
    controllers.departures.listBatches,
  );
  router.post(
    '/trips/:tripId/departures/replicate-costing',
    requirePermission(PERMISSIONS.TRIPS_MANAGE),
    controllers.departures.replicateCosting,
  );
  router.post(
    '/trips/:tripId/departures',
    requirePermission(PERMISSIONS.TRIPS_MANAGE),
    controllers.departures.createBatch,
  );
  router.patch(
    '/trips/:tripId/departures/:batchId',
    requirePermission(PERMISSIONS.TRIPS_MANAGE),
    controllers.departures.updateBatch,
  );
  router.delete(
    '/trips/:tripId/departures/:batchId',
    requirePermission(PERMISSIONS.TRIPS_MANAGE),
    controllers.departures.deleteBatch,
  );

  router.get(
    '/service-inventory',
    requirePermission(PERMISSIONS.SERVICES_READ),
    controllers.serviceInventory.list,
  );
  router.get(
    '/service-inventory/destinations',
    requirePermission(PERMISSIONS.SERVICES_READ),
    controllers.serviceInventory.listDestinations,
  );
  router.get(
    '/service-inventory/:id',
    requirePermission(PERMISSIONS.SERVICES_READ),
    controllers.serviceInventory.getById,
  );
  router.post(
    '/service-inventory',
    requirePermission(PERMISSIONS.SERVICES_MANAGE),
    controllers.serviceInventory.create,
  );
  router.patch(
    '/service-inventory/:id',
    requirePermission(PERMISSIONS.SERVICES_MANAGE),
    controllers.serviceInventory.update,
  );

  return router;
}
