import type { RequestHandler } from 'express';
import type {
  GetGeoImportUseCase,
  ListGeoImportsUseCase,
  RetryGeoImportUseCase,
  StartGeoImportUseCase,
  ValidateGeoImportUseCase,
} from '../../../application/use-cases/geo-imports/geo-import.use-cases.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import {
  createGeoImportBodySchema,
  geoImportIdParamSchema,
  listGeoImportsQuerySchema,
  validateGeoImportBodySchema,
} from '../schemas/geo-import.schemas.js';

export class GeoImportController {
  constructor(
    private readonly validateImport: ValidateGeoImportUseCase,
    private readonly startImport: StartGeoImportUseCase,
    private readonly listImports: ListGeoImportsUseCase,
    private readonly getImport: GetGeoImportUseCase,
    private readonly retryImport: RetryGeoImportUseCase,
  ) {}

  validate: RequestHandler = async (request, response) => {
    const input = validateGeoImportBodySchema.parse(request.body);
    response.status(200).json({ data: await this.validateImport.execute(input.countryCode) });
  };

  start: RequestHandler = async (request, response) => {
    const input = createGeoImportBodySchema.parse(request.body);
    response.status(202).json({
      data: await this.startImport.execute(input, getAuthenticatedUserId(request)),
    });
  };

  list: RequestHandler = async (request, response) => {
    const query = listGeoImportsQuerySchema.parse(request.query);
    response.status(200).json(await this.listImports.execute(query));
  };

  detail: RequestHandler = async (request, response) => {
    const { id } = geoImportIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.getImport.execute(id) });
  };

  retry: RequestHandler = async (request, response) => {
    const { id } = geoImportIdParamSchema.parse(request.params);
    response
      .status(202)
      .json({ data: await this.retryImport.execute(id, getAuthenticatedUserId(request)) });
  };
}
