import type { RequestHandler } from 'express';
import { resolve } from 'node:path';
import type { MediaDirectUploadPort } from '../application/ports/media-direct-upload.port.js';
import type { MediaStoragePort } from '../application/ports/media-storage.port.js';
import { CheckPermissionUseCase } from '../application/use-cases/auth/check-permission.use-case.js';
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
import {
  CreateDestinationCategoryUseCase,
  ListDestinationCategoriesUseCase,
  UpdateDestinationCategoryUseCase,
} from '../application/use-cases/destination-categories/destination-category.use-cases.js';
import {
  CreateDestinationUseCase,
  GetDestinationOverviewUseCase,
  GetDestinationUseCase,
  ListDestinationsUseCase,
  SearchDestinationsUseCase,
  TransitionDestinationUseCase,
  UpdateDestinationUseCase,
} from '../application/use-cases/destinations/destination.use-cases.js';
import { CreateDesignationUseCase } from '../application/use-cases/designations/create-designation.use-case.js';
import { DeleteDesignationUseCase } from '../application/use-cases/designations/delete-designation.use-case.js';
import { ListDesignationsUseCase } from '../application/use-cases/designations/list-designations.use-case.js';
import { UpdateDesignationUseCase } from '../application/use-cases/designations/update-designation.use-case.js';
import {
  GetGeoPlaceAncestorsUseCase,
  GetGeoPlaceChildrenUseCase,
  GetGeoPlaceNamesUseCase,
  GetGeoPlaceRelationsUseCase,
  GetGeoPlaceUseCase,
  GetCountryUseCase,
  ListAdministrativeAreaChildrenUseCase,
  ListCountriesUseCase,
  ListCountryAdministrativeAreasUseCase,
  ListFeatureClassesUseCase,
  ListFeatureCodesUseCase,
} from '../application/use-cases/geo/geo-details.use-cases.js';
import {
  ListGeoPlacesUseCase,
  SearchGeoUseCase,
  SearchNearbyGeoUseCase,
  SuggestGeoUseCase,
} from '../application/use-cases/geo/geo-search.use-cases.js';
import {
  GetGeoImportUseCase,
  ListGeoImportsUseCase,
  RetryGeoImportUseCase,
  StartGeoImportUseCase,
  ValidateGeoImportUseCase,
} from '../application/use-cases/geo-imports/geo-import.use-cases.js';
import {
  CompleteMediaUploadUseCase,
  CreateMediaAssetUseCase,
  CreateMediaFolderUseCase,
  DeleteMediaAssetUseCase,
  DeleteMediaFolderUseCase,
  ListMediaAssetsUseCase,
  ListMediaFoldersUseCase,
  ListMediaTagsUseCase,
  PresignMediaUploadUseCase,
  UpdateMediaAssetUseCase,
  UpdateMediaFolderUseCase,
} from '../application/use-cases/media/media.use-cases.js';
import {
  CreateProductAudienceUseCase,
  CreateProductThemeUseCase,
  ListProductAudiencesUseCase,
  ListProductThemesUseCase,
} from '../application/use-cases/products/product-option.use-cases.js';
import {
  CreateProductUseCase,
  GetProductPublishingChecksUseCase,
  GetProductUseCase,
  ListProductsUseCase,
  PublishProductUseCase,
  SaveProductDraftUseCase,
  UpdateProductInclusionExclusionFaqUseCase,
  UpdateProductMediaUseCase,
  UpdateProductItineraryUseCase,
  UpdateProductPackagesUseCase,
  UpdateProductUseCase,
  type ProductDependencies,
} from '../application/use-cases/products/product.use-cases.js';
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
import type { PermissionKey } from '../domain/entities/permission-rule.entity.js';
import { MongooseDestinationReferenceAdapter } from '../infrastructure/destination/destination-reference.adapter.js';
import { GoogleAuthLibraryIdentityVerifier } from '../infrastructure/auth/google-auth-library-identity-verifier.js';
import { JoseTokenService } from '../infrastructure/auth/jose-token-service.js';
import type { Env } from '../infrastructure/config/env.js';
import { GeoNamesImporter } from '../infrastructure/geo-import/geonames-importer.js';
import { LocalMediaStorageAdapter } from '../infrastructure/media/local-media-storage.adapter.js';
import { S3MediaStorageAdapter } from '../infrastructure/media/s3-media-storage.adapter.js';
import { MongooseActivityRepository } from '../infrastructure/database/mongoose/repositories/mongoose-activity.repository.js';
import { MongooseAuditLogRepository } from '../infrastructure/database/mongoose/repositories/mongoose-audit-log.repository.js';
import { MongooseDepartmentRepository } from '../infrastructure/database/mongoose/repositories/mongoose-department.repository.js';
import { MongooseDesignationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-designation.repository.js';
import { MongooseDestinationCategoryRepository } from '../infrastructure/database/mongoose/repositories/mongoose-destination-category.repository.js';
import { MongooseDestinationRepository } from '../infrastructure/database/mongoose/repositories/mongoose-destination.repository.js';
import { MongooseGeoRepository } from '../infrastructure/database/mongoose/repositories/mongoose-geo.repository.js';
import { MongooseImportJobRepository } from '../infrastructure/database/mongoose/repositories/mongoose-import-job.repository.js';
import { MongooseMediaAssetRepository } from '../infrastructure/database/mongoose/repositories/mongoose-media-asset.repository.js';
import { MongooseMediaFolderRepository } from '../infrastructure/database/mongoose/repositories/mongoose-media-folder.repository.js';
import { MongoosePermissionRuleRepository } from '../infrastructure/database/mongoose/repositories/mongoose-permission-rule.repository.js';
import {
  MongooseProductAudienceRepository,
  MongooseProductThemeRepository,
} from '../infrastructure/database/mongoose/repositories/mongoose-product-option.repository.js';
import { MongooseProductRepository } from '../infrastructure/database/mongoose/repositories/mongoose-product.repository.js';
import { MongooseStayRepository } from '../infrastructure/database/mongoose/repositories/mongoose-stay.repository.js';
import { MongooseSupplyOptionRepository } from '../infrastructure/database/mongoose/repositories/mongoose-supply-option.repository.js';
import { MongooseTransportRepository } from '../infrastructure/database/mongoose/repositories/mongoose-transport.repository.js';
import { MongooseUserRepository } from '../infrastructure/database/mongoose/repositories/mongoose-user.repository.js';
import { ActivityController } from '../presentation/http/controllers/activity.controller.js';
import { AuthController } from '../presentation/http/controllers/auth.controller.js';
import { DepartmentController } from '../presentation/http/controllers/department.controller.js';
import { DesignationController } from '../presentation/http/controllers/designation.controller.js';
import { DestinationCategoryController } from '../presentation/http/controllers/destination-category.controller.js';
import { DestinationController } from '../presentation/http/controllers/destination.controller.js';
import { GeoImportController } from '../presentation/http/controllers/geo-import.controller.js';
import { GeoController } from '../presentation/http/controllers/geo.controller.js';
import { MediaController } from '../presentation/http/controllers/media.controller.js';
import { PermissionController } from '../presentation/http/controllers/permission.controller.js';
import { ProductController } from '../presentation/http/controllers/product.controller.js';
import { StayController } from '../presentation/http/controllers/stay.controller.js';
import { SupplyOptionController } from '../presentation/http/controllers/supply-option.controller.js';
import { TransportController } from '../presentation/http/controllers/transport.controller.js';
import { UserController } from '../presentation/http/controllers/user.controller.js';
import { createAuthMiddleware } from '../presentation/http/middlewares/auth.middleware.js';
import { createMediaUploadMiddleware } from '../presentation/http/middlewares/media-upload.middleware.js';
import { createPermissionMiddleware } from '../presentation/http/middlewares/permission.middleware.js';

export interface Container {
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
  mediaStaticDir?: string;
  mediaUploadMiddleware: RequestHandler;
  permissionController: PermissionController;
  productController: ProductController;
  requirePermission: (permission: PermissionKey) => RequestHandler;
  stayController: StayController;
  supplyOptionController: SupplyOptionController;
  transportController: TransportController;
  userController: UserController;
}

export interface ContainerOverrides {
  mediaStorage?: MediaStoragePort;
  mediaDirectUpload?: MediaDirectUploadPort;
}

export function buildContainer(env: Env, overrides: ContainerOverrides = {}): Container {
  const activityRepository = new MongooseActivityRepository();
  const auditLogRepository = new MongooseAuditLogRepository();
  const departmentRepository = new MongooseDepartmentRepository();
  const designationRepository = new MongooseDesignationRepository();
  const destinationCategoryRepository = new MongooseDestinationCategoryRepository();
  const destinationReferenceAdapter = new MongooseDestinationReferenceAdapter();
  const destinationRepository = new MongooseDestinationRepository();
  const geoRepository = new MongooseGeoRepository();
  const importJobRepository = new MongooseImportJobRepository();
  const mediaAssetRepository = new MongooseMediaAssetRepository();
  const mediaFolderRepository = new MongooseMediaFolderRepository();
  const permissionRuleRepository = new MongoosePermissionRuleRepository();
  const productAudienceRepository = new MongooseProductAudienceRepository();
  const productRepository = new MongooseProductRepository();
  const productThemeRepository = new MongooseProductThemeRepository();
  const stayRepository = new MongooseStayRepository();
  const supplyOptionRepository = new MongooseSupplyOptionRepository();
  const transportRepository = new MongooseTransportRepository();
  const userRepository = new MongooseUserRepository();
  const geoImporter = new GeoNamesImporter(
    env.GEONAMES_DATA_DIR,
    importJobRepository,
    auditLogRepository,
  );

  const mediaStorageDriver =
    env.MEDIA_STORAGE_DRIVER ??
    (env.AWS_S3_BUCKET ? 's3' : env.NODE_ENV === 'production' ? 's3' : 'local');
  let mediaStorage: MediaStoragePort;
  let mediaDirectUpload: MediaDirectUploadPort | null = null;
  let mediaStaticDir: string | undefined;
  if (overrides.mediaStorage) {
    mediaStorage = overrides.mediaStorage;
    mediaDirectUpload = overrides.mediaDirectUpload ?? null;
  } else if (mediaStorageDriver === 's3') {
    const s3MediaStorage = new S3MediaStorageAdapter({
      region: env.AWS_REGION,
      bucket: env.AWS_S3_BUCKET,
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      sessionToken: env.AWS_SESSION_TOKEN,
      endpoint: env.AWS_S3_ENDPOINT,
      publicBaseUrl: env.AWS_S3_PUBLIC_BASE_URL,
      forcePathStyle: env.AWS_S3_FORCE_PATH_STYLE,
    });
    mediaStorage = s3MediaStorage;
    mediaDirectUpload = overrides.mediaDirectUpload ?? s3MediaStorage;
  } else {
    const localMediaStorage = new LocalMediaStorageAdapter(
      resolve(process.cwd(), env.MEDIA_LOCAL_DIR),
      env.MEDIA_LOCAL_PUBLIC_BASE_URL || `http://localhost:${env.PORT}/api/v1/media/files`,
    );
    mediaStorage = localMediaStorage;
    mediaDirectUpload = overrides.mediaDirectUpload ?? null;
    mediaStaticDir = localMediaStorage.directory;
  }
  const mediaMaxImageBytes = env.MEDIA_MAX_UPLOAD_MB * 1024 * 1024;
  const mediaMaxVideoBytes = env.MEDIA_MAX_VIDEO_UPLOAD_MB * 1024 * 1024;
  const mediaMaxUploadBytes = Math.max(mediaMaxImageBytes, mediaMaxVideoBytes);

  const tokenService = new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  const googleIdentities = new GoogleAuthLibraryIdentityVerifier(env.GOOGLE_CLIENT_ID);
  const verifyAccessTokenUseCase = new VerifyAccessTokenUseCase(tokenService);
  const checkPermissionUseCase = new CheckPermissionUseCase(
    userRepository,
    permissionRuleRepository,
  );
  const requirePermission = (permission: PermissionKey): RequestHandler =>
    createPermissionMiddleware(checkPermissionUseCase, permission);

  const productDependencies: ProductDependencies = {
    products: productRepository,
    audiences: productAudienceRepository,
    themes: productThemeRepository,
    destinationReferences: destinationReferenceAdapter,
    activities: activityRepository,
    stays: stayRepository,
    supplyOptions: supplyOptionRepository,
    mediaAssets: mediaAssetRepository,
    auditLogs: auditLogRepository,
  };

  const listDestinationsUseCase = new ListDestinationsUseCase(
    destinationRepository,
    destinationCategoryRepository,
    geoRepository,
    userRepository,
  );

  return {
    activityController: new ActivityController(
      new ListActivitiesUseCase(activityRepository, supplyOptionRepository),
      new CreateActivityUseCase(
        activityRepository,
        supplyOptionRepository,
        destinationReferenceAdapter,
      ),
      new UpdateActivityUseCase(
        activityRepository,
        supplyOptionRepository,
        destinationReferenceAdapter,
      ),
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
      new CreateDepartmentUseCase(departmentRepository),
      new UpdateDepartmentUseCase(departmentRepository),
      new DeleteDepartmentUseCase(departmentRepository),
    ),
    designationController: new DesignationController(
      new ListDesignationsUseCase(designationRepository),
      new CreateDesignationUseCase(designationRepository),
      new UpdateDesignationUseCase(designationRepository),
      new DeleteDesignationUseCase(designationRepository),
    ),
    destinationCategoryController: new DestinationCategoryController(
      new ListDestinationCategoriesUseCase(destinationCategoryRepository),
      new CreateDestinationCategoryUseCase(destinationCategoryRepository, auditLogRepository),
      new UpdateDestinationCategoryUseCase(destinationCategoryRepository, auditLogRepository),
    ),
    destinationController: new DestinationController(
      new GetDestinationOverviewUseCase(
        geoRepository,
        destinationRepository,
        importJobRepository,
        auditLogRepository,
      ),
      listDestinationsUseCase,
      new SearchDestinationsUseCase(listDestinationsUseCase),
      new GetDestinationUseCase(
        destinationRepository,
        destinationCategoryRepository,
        geoRepository,
        userRepository,
      ),
      new CreateDestinationUseCase(
        destinationRepository,
        destinationCategoryRepository,
        geoRepository,
        userRepository,
        auditLogRepository,
      ),
      new UpdateDestinationUseCase(
        destinationRepository,
        destinationCategoryRepository,
        geoRepository,
        userRepository,
        auditLogRepository,
      ),
      new TransitionDestinationUseCase(
        destinationRepository,
        destinationCategoryRepository,
        geoRepository,
        userRepository,
        auditLogRepository,
      ),
    ),
    geoController: new GeoController(
      new SearchGeoUseCase(geoRepository, destinationRepository),
      new SuggestGeoUseCase(geoRepository, destinationRepository),
      new SearchNearbyGeoUseCase(geoRepository),
      new ListGeoPlacesUseCase(geoRepository, destinationRepository),
      new GetGeoPlaceUseCase(geoRepository),
      new GetGeoPlaceChildrenUseCase(geoRepository),
      new GetGeoPlaceAncestorsUseCase(geoRepository),
      new GetGeoPlaceRelationsUseCase(geoRepository),
      new GetGeoPlaceNamesUseCase(geoRepository),
      new ListCountriesUseCase(geoRepository),
      new GetCountryUseCase(geoRepository),
      new ListCountryAdministrativeAreasUseCase(geoRepository),
      new ListAdministrativeAreaChildrenUseCase(geoRepository),
      new ListFeatureClassesUseCase(geoRepository),
      new ListFeatureCodesUseCase(geoRepository),
    ),
    geoImportController: new GeoImportController(
      new ValidateGeoImportUseCase(geoImporter),
      new StartGeoImportUseCase(importJobRepository, geoImporter, auditLogRepository),
      new ListGeoImportsUseCase(importJobRepository),
      new GetGeoImportUseCase(importJobRepository),
      new RetryGeoImportUseCase(importJobRepository, geoImporter, auditLogRepository),
    ),
    mediaController: new MediaController(
      new ListMediaFoldersUseCase(mediaFolderRepository, mediaAssetRepository),
      new CreateMediaFolderUseCase(mediaFolderRepository),
      new UpdateMediaFolderUseCase(mediaFolderRepository, mediaAssetRepository),
      new DeleteMediaFolderUseCase(mediaFolderRepository, mediaAssetRepository, mediaStorage),
      new ListMediaAssetsUseCase(
        mediaFolderRepository,
        mediaAssetRepository,
        destinationReferenceAdapter,
      ),
      new CreateMediaAssetUseCase(
        mediaFolderRepository,
        mediaAssetRepository,
        mediaStorage,
        destinationReferenceAdapter,
        mediaMaxImageBytes,
        mediaMaxVideoBytes,
      ),
      new DeleteMediaAssetUseCase(mediaAssetRepository, mediaStorage),
      new ListMediaTagsUseCase(mediaAssetRepository),
      new PresignMediaUploadUseCase(
        mediaFolderRepository,
        mediaAssetRepository,
        destinationReferenceAdapter,
        mediaDirectUpload,
        mediaMaxImageBytes,
        mediaMaxVideoBytes,
        env.MEDIA_UPLOAD_URL_EXPIRES_IN_SECONDS,
      ),
      new CompleteMediaUploadUseCase(
        mediaFolderRepository,
        mediaAssetRepository,
        mediaStorage,
        destinationReferenceAdapter,
        mediaDirectUpload,
        mediaMaxImageBytes,
        mediaMaxVideoBytes,
      ),
      new UpdateMediaAssetUseCase(mediaAssetRepository, destinationReferenceAdapter),
      {
        directUpload: mediaDirectUpload !== null,
        maxImageUploadMb: env.MEDIA_MAX_UPLOAD_MB,
        maxVideoUploadMb: env.MEDIA_MAX_VIDEO_UPLOAD_MB,
      },
    ),
    mediaStaticDir,
    mediaUploadMiddleware: createMediaUploadMiddleware(mediaMaxUploadBytes),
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
      ),
      new GetUserPermissionsUseCase(userRepository, permissionRuleRepository),
    ),
    productController: new ProductController(
      new ListProductsUseCase(productDependencies),
      new GetProductUseCase(productDependencies),
      new CreateProductUseCase(productDependencies),
      new UpdateProductUseCase(productDependencies),
      new UpdateProductPackagesUseCase(productDependencies),
      new UpdateProductItineraryUseCase(productDependencies),
      new UpdateProductInclusionExclusionFaqUseCase(productDependencies),
      new UpdateProductMediaUseCase(productDependencies),
      new GetProductPublishingChecksUseCase(productDependencies),
      new SaveProductDraftUseCase(productDependencies),
      new PublishProductUseCase(productDependencies),
      new ListProductAudiencesUseCase(productAudienceRepository),
      new CreateProductAudienceUseCase(productAudienceRepository),
      new ListProductThemesUseCase(productThemeRepository),
      new CreateProductThemeUseCase(productThemeRepository),
    ),
    requirePermission,
    stayController: new StayController(
      new ListStaysUseCase(stayRepository, supplyOptionRepository),
      new CreateStayUseCase(stayRepository, supplyOptionRepository, destinationReferenceAdapter),
      new UpdateStayUseCase(stayRepository, supplyOptionRepository, destinationReferenceAdapter),
      new ListStayOptionsUseCase(supplyOptionRepository),
      new CreateAmenityUseCase(supplyOptionRepository),
    ),
    supplyOptionController: new SupplyOptionController(
      new ListSupplyOptionsUseCase(supplyOptionRepository),
      new CreateSupplyOptionUseCase(supplyOptionRepository),
      new UpdateSupplyOptionUseCase(supplyOptionRepository),
      new DeleteSupplyOptionUseCase(supplyOptionRepository),
    ),
    transportController: new TransportController(
      new ListTransportsUseCase(transportRepository, supplyOptionRepository),
      new CreateTransportUseCase(transportRepository, supplyOptionRepository),
      new UpdateTransportUseCase(transportRepository, supplyOptionRepository),
    ),
    userController: new UserController(
      new ListUsersUseCase(userRepository, departmentRepository, designationRepository),
      new CreateUserUseCase(userRepository, departmentRepository, designationRepository),
      new UpdateUserUseCase(userRepository, departmentRepository, designationRepository),
    ),
  };
}
