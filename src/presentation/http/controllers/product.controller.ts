import type { RequestHandler } from 'express';
import type {
  CreateProductAudienceUseCase,
  CreateProductThemeUseCase,
  ListProductAudiencesUseCase,
  ListProductThemesUseCase,
} from '../../../application/use-cases/products/product-option.use-cases.js';
import type {
  CreateProductUseCase,
  GetProductPublishingChecksUseCase,
  GetProductUseCase,
  ListProductsUseCase,
  PublishProductUseCase,
  SaveProductDraftUseCase,
  UpdateProductInclusionExclusionFaqUseCase,
  UpdateProductItineraryUseCase,
  UpdateProductMediaUseCase,
  UpdateProductPackagesUseCase,
  UpdateProductUseCase,
} from '../../../application/use-cases/products/product.use-cases.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import {
  createProductBodySchema,
  listProductsQuerySchema,
  productIdParamSchema,
  productOptionBodySchema,
  updateProductBodySchema,
  updateProductInclusionExclusionFaqBodySchema,
  updateProductItineraryBodySchema,
  updateProductMediaBodySchema,
  updateProductPackagesBodySchema,
} from '../schemas/product.schemas.js';

export class ProductController {
  constructor(
    private readonly listProductsUseCase: ListProductsUseCase,
    private readonly getProductUseCase: GetProductUseCase,
    private readonly createProductUseCase: CreateProductUseCase,
    private readonly updateProductUseCase: UpdateProductUseCase,
    private readonly updateProductPackagesUseCase: UpdateProductPackagesUseCase,
    private readonly updateProductItineraryUseCase: UpdateProductItineraryUseCase,
    private readonly updateProductInclusionExclusionFaqUseCase: UpdateProductInclusionExclusionFaqUseCase,
    private readonly updateProductMediaUseCase: UpdateProductMediaUseCase,
    private readonly getProductPublishingChecksUseCase: GetProductPublishingChecksUseCase,
    private readonly saveProductDraftUseCase: SaveProductDraftUseCase,
    private readonly publishProductUseCase: PublishProductUseCase,
    private readonly listProductAudiencesUseCase: ListProductAudiencesUseCase,
    private readonly createProductAudienceUseCase: CreateProductAudienceUseCase,
    private readonly listProductThemesUseCase: ListProductThemesUseCase,
    private readonly createProductThemeUseCase: CreateProductThemeUseCase,
  ) {}

  list: RequestHandler = async (request, response) => {
    const query = listProductsQuerySchema.parse(request.query);
    const result = await this.listProductsUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  get: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.getProductUseCase.execute(id) });
  };

  create: RequestHandler = async (request, response) => {
    const input = createProductBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response.status(201).json({ data: await this.createProductUseCase.execute(input, actorId) });
  };

  update: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const input = updateProductBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response
      .status(200)
      .json({ data: await this.updateProductUseCase.execute(id, input, actorId) });
  };

  updatePackages: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const { packages } = updateProductPackagesBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response
      .status(200)
      .json({ data: await this.updateProductPackagesUseCase.execute(id, packages, actorId) });
  };

  updateItinerary: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const input = updateProductItineraryBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response
      .status(200)
      .json({ data: await this.updateProductItineraryUseCase.execute(id, input, actorId) });
  };

  updateInclusionExclusionFaq: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const input = updateProductInclusionExclusionFaqBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response.status(200).json({
      data: await this.updateProductInclusionExclusionFaqUseCase.execute(id, input, actorId),
    });
  };

  updateMedia: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const input = updateProductMediaBodySchema.parse(request.body);
    const actorId = getAuthenticatedUserId(request);
    response
      .status(200)
      .json({ data: await this.updateProductMediaUseCase.execute(id, input, actorId) });
  };

  getPublishingChecks: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    response.status(200).json({
      data: await this.getProductPublishingChecksUseCase.execute(id),
    });
  };

  saveDraft: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const actorId = getAuthenticatedUserId(request);
    response.status(200).json({
      data: await this.saveProductDraftUseCase.execute(id, actorId),
    });
  };

  publish: RequestHandler = async (request, response) => {
    const { id } = productIdParamSchema.parse(request.params);
    const actorId = getAuthenticatedUserId(request);
    response.status(200).json({ data: await this.publishProductUseCase.execute(id, actorId) });
  };

  listAudiences: RequestHandler = async (_request, response) => {
    response.status(200).json({ data: await this.listProductAudiencesUseCase.execute() });
  };

  createAudience: RequestHandler = async (request, response) => {
    const { name } = productOptionBodySchema.parse(request.body);
    response.status(201).json({ data: await this.createProductAudienceUseCase.execute(name) });
  };

  listThemes: RequestHandler = async (_request, response) => {
    response.status(200).json({ data: await this.listProductThemesUseCase.execute() });
  };

  createTheme: RequestHandler = async (request, response) => {
    const { name } = productOptionBodySchema.parse(request.body);
    response.status(201).json({ data: await this.createProductThemeUseCase.execute(name) });
  };
}
