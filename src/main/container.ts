import type { RequestHandler } from 'express';
import { CreateActivityUseCase } from '../application/use-cases/activities/create-activity.use-case.js';
import { ListActivitiesUseCase } from '../application/use-cases/activities/list-activities.use-case.js';
import { UpdateActivityUseCase } from '../application/use-cases/activities/update-activity.use-case.js';
import { GetCurrentSessionUseCase } from '../application/use-cases/auth/get-current-session.use-case.js';
import { LoginWithGoogleUseCase } from '../application/use-cases/auth/login-with-google.use-case.js';
import { VerifyAccessTokenUseCase } from '../application/use-cases/auth/verify-access-token.use-case.js';
import { CreateDepartmentUseCase } from '../application/use-cases/departments/create-department.use-case.js';
import { DeleteDepartmentUseCase } from '../application/use-cases/departments/delete-department.use-case.js';
import { ListDepartmentsUseCase } from '../application/use-cases/departments/list-departments.use-case.js';
import { UpdateDepartmentUseCase } from '../application/use-cases/departments/update-department.use-case.js';
import { CreateDesignationUseCase } from '../application/use-cases/designations/create-designation.use-case.js';
import { DeleteDesignationUseCase } from '../application/use-cases/designations/delete-designation.use-case.js';
import { ListDesignationsUseCase } from '../application/use-cases/designations/list-designations.use-case.js';
import { UpdateDesignationUseCase } from '../application/use-cases/designations/update-designation.use-case.js';
import { GetPermissionSettingsUseCase } from '../application/use-cases/permissions/get-permission-settings.use-case.js';
import { GetUserPermissionsUseCase } from '../application/use-cases/permissions/get-user-permissions.use-case.js';
import { SetPermissionRuleUseCase } from '../application/use-cases/permissions/set-permission-rule.use-case.js';
import { CreateAmenityUseCase } from '../application/use-cases/stays/create-amenity.use-case.js';
import { CreateStayUseCase } from '../application/use-cases/stays/create-stay.use-case.js';
import { ListStayOptionsUseCase } from '../application/use-cases/stays/list-stay-options.use-case.js';
import { ListStaysUseCase } from '../application/use-cases/stays/list-stays.use-case.js';
import { UpdateStayUseCase } from '../application/use-cases/stays/update-stay.use-case.js';
import { CreateSupplyOptionUseCase } from '../application/use-cases/supply-options/create-supply-option.use-case.js';
import { DeleteSupplyOptionUseCase } from '../application/use-cases/supply-options/delete-supply-option.use-case.js';
import { ListSupplyOptionsUseCase } from '../application/use-cases/supply-options/list-supply-options.use-case.js';
import { UpdateSupplyOptionUseCase } from '../application/use-cases/supply-options/update-supply-option.use-case.js';
import { CreateTransportUseCase } from '../application/use-cases/transports/create-transport.use-case.js';
import { ListTransportsUseCase } from '../application/use-cases/transports/list-transports.use-case.js';
import { UpdateTransportUseCase } from '../application/use-cases/transports/update-transport.use-case.js';
import { CreateUserUseCase } from '../application/use-cases/users/create-user.use-case.js';
import { ListUsersUseCase } from '../application/use-cases/users/list-users.use-case.js';
import { UpdateUserUseCase } from '../application/use-cases/users/update-user.use-case.js';
import { GoogleAuthLibraryIdentityVerifier } from '../infrastructure/auth/google-auth-library-identity-verifier.js';
import { JoseTokenService } from '../infrastructure/auth/jose-token-service.js';
import type { Env } from '../infrastructure/config/env.js';
import { MongooseActivityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseDepartmentRepository } from '../infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongoosePermissionRuleRepository } from '../infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseTransportRepository } from '../infrastructure/database/mongoose/repositories/mongoose-transport.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { CryptoIdGenerator } from '../infrastructure/id/crypto-id-generator.js';
import { ActivityController } from '../presentation/http/controllers/activity.controller.js';
import { AuthController } from '../presentation/http/controllers/auth.controller.js';
import { DepartmentController } from '../presentation/http/controllers/department.controller.js';
import { DesignationController } from '../presentation/http/controllers/designation.controller.js';
import { PermissionController } from '../presentation/http/controllers/permission.controller.js';
import { StayController } from '../presentation/http/controllers/stay.controller.js';
import { SupplyOptionController } from '../presentation/http/controllers/supply-option.controller.js';
import { TransportController } from '../presentation/http/controllers/transport.controller.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';
import { createAuthMiddleware } from '../presentation/http/middlewares/auth.middleware.js';

export interface Container {
  activityController: ActivityController;
  authController: AuthController;
  authMiddleware: RequestHandler;
  departmentController: DepartmentController;
  designationController: DesignationController;
  permissionController: PermissionController;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
  userController: UserController;
}

export function buildContainer(env: Env): Container {
  const activityRepository = new MongooseActivityRepository();
  const departmentRepository = new MongooseDepartmentRepository();
  const designationRepository = new MongooseDesignationRepository();
  const permissionRuleRepository = new MongoosePermissionRuleRepository();
  const stayRepository = new MongooseStayRepository();
  const supplyOptionRepository = new MongooseSupplyOptionRepository();
  const transportRepository = new MongooseTransportRepository();
  const userRepository = new MongooseUserRepository();
  const idGenerator = new CryptoIdGenerator();

  const tokenService = new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const googleIdentities = new GoogleAuthLibraryIdentityVerifier(env.GOOGLE_CLIENT_ID);
  const verifyAccessTokenUseCase = new VerifyAccessTokenUseCase(tokenService);

  return {
    activityController: new ActivityController(
      new ListActivitiesUseCase(activityRepository, supplyOptionRepository),
      new CreateActivityUseCase(activityRepository, supplyOptionRepository, idGenerator),
      new UpdateActivityUseCase(activityRepository, supplyOptionRepository),
    ),
    authController: new AuthController(
      new LoginWithGoogleUseCase(
        googleIdentities,
        userRepository,
        departmentRepository,
        designationRepository,
        permissionRuleRepository,
        tokenService,
        env.GOOGLE_ALLOWED_DOMAIN,
      ),
      new GetCurrentSessionUseCase(
        userRepository,
        departmentRepository,
        designationRepository,
        permissionRuleRepository,
      ),
    ),
    authMiddleware: createAuthMiddleware(verifyAccessTokenUseCase),
    departmentController: new DepartmentController(
      new ListDepartmentsUseCase(departmentRepository),
      new CreateDepartmentUseCase(departmentRepository, idGenerator),
      new UpdateDepartmentUseCase(departmentRepository),
      new DeleteDepartmentUseCase(departmentRepository),
    ),
    designationController: new DesignationController(
      new ListDesignationsUseCase(designationRepository),
      new CreateDesignationUseCase(designationRepository, idGenerator),
      new UpdateDesignationUseCase(designationRepository),
      new DeleteDesignationUseCase(designationRepository),
    ),
    permissionController: new PermissionController(
      new GetPermissionSettingsUseCase(
        departmentRepository,
        designationRepository,
        permissionRuleRepository,
      ),
      new SetPermissionRuleUseCase(
        permissionRuleRepository,
        departmentRepository,
        designationRepository,
        idGenerator,
      ),
      new GetUserPermissionsUseCase(userRepository, permissionRuleRepository),
    ),
    stayController: new StayController(
      new ListStaysUseCase(stayRepository, supplyOptionRepository),
      new CreateStayUseCase(stayRepository, supplyOptionRepository, idGenerator),
      new UpdateStayUseCase(stayRepository, supplyOptionRepository),
      new ListStayOptionsUseCase(supplyOptionRepository),
      new CreateAmenityUseCase(supplyOptionRepository, idGenerator),
    ),
    supplyOptionController: new SupplyOptionController(
      new ListSupplyOptionsUseCase(supplyOptionRepository),
      new CreateSupplyOptionUseCase(supplyOptionRepository, idGenerator),
      new UpdateSupplyOptionUseCase(supplyOptionRepository),
      new DeleteSupplyOptionUseCase(supplyOptionRepository),
    ),
    transportController: new TransportController(
      new ListTransportsUseCase(transportRepository, supplyOptionRepository),
      new CreateTransportUseCase(transportRepository, supplyOptionRepository, idGenerator),
      new UpdateTransportUseCase(transportRepository, supplyOptionRepository),
    ),
    userController: new UserController(
      new ListUsersUseCase(userRepository, departmentRepository, designationRepository),
      new CreateUserUseCase(
        userRepository,
        departmentRepository,
        designationRepository,
        idGenerator,
      ),
      new UpdateUserUseCase(userRepository, departmentRepository, designationRepository),
    ),
  };
}
