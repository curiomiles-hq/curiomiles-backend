import type { RequestHandler } from 'express';
import type {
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
} from '../../../application/use-cases/media/media.use-cases.js';
import type { MediaConfigDTO } from '../../../application/dtos/media.dto.js';
import { DomainError } from '../../../domain/errors/domain.error.js';
import { getAuthenticatedUserId } from '../middlewares/auth.middleware.js';
import {
  completeMediaUploadBodySchema,
  listMediaAssetsQuerySchema,
  listMediaTagsQuerySchema,
  mediaAssetIdParamSchema,
  mediaAssetUploadBodySchema,
  mediaFolderAssetsParamSchema,
  mediaFolderCreateBodySchema,
  mediaFolderIdParamSchema,
  mediaFolderUpdateBodySchema,
  presignMediaUploadBodySchema,
  updateMediaAssetBodySchema,
} from '../schemas/media.schemas.js';

export class MediaController {
  constructor(
    private readonly listFoldersUseCase: ListMediaFoldersUseCase,
    private readonly createFolderUseCase: CreateMediaFolderUseCase,
    private readonly updateFolderUseCase: UpdateMediaFolderUseCase,
    private readonly deleteFolderUseCase: DeleteMediaFolderUseCase,
    private readonly listAssetsUseCase: ListMediaAssetsUseCase,
    private readonly createAssetUseCase: CreateMediaAssetUseCase,
    private readonly deleteAssetUseCase: DeleteMediaAssetUseCase,
    private readonly listTagsUseCase: ListMediaTagsUseCase,
    private readonly presignUploadUseCase: PresignMediaUploadUseCase,
    private readonly completeUploadUseCase: CompleteMediaUploadUseCase,
    private readonly updateAssetUseCase: UpdateMediaAssetUseCase,
    private readonly mediaConfig: MediaConfigDTO,
  ) {}

  config: RequestHandler = async (_request, response) => {
    response.status(200).json({ data: this.mediaConfig });
  };

  listTags: RequestHandler = async (request, response) => {
    const query = listMediaTagsQuerySchema.parse(request.query);
    response.status(200).json({ data: await this.listTagsUseCase.execute(query.q) });
  };

  listFolders: RequestHandler = async (_request, response) => {
    response.status(200).json({ data: await this.listFoldersUseCase.execute() });
  };

  createFolder: RequestHandler = async (request, response) => {
    const input = mediaFolderCreateBodySchema.parse(request.body);
    response.status(201).json({
      data: await this.createFolderUseCase.execute(input, getAuthenticatedUserId(request)),
    });
  };

  updateFolder: RequestHandler = async (request, response) => {
    const { id } = mediaFolderIdParamSchema.parse(request.params);
    const changes = mediaFolderUpdateBodySchema.parse(request.body);
    response.status(200).json({
      data: await this.updateFolderUseCase.execute(id, changes),
    });
  };

  deleteFolder: RequestHandler = async (request, response) => {
    const { id } = mediaFolderIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.deleteFolderUseCase.execute(id) });
  };

  listAssets: RequestHandler = async (request, response) => {
    const query = listMediaAssetsQuerySchema.parse(request.query);
    const result = await this.listAssetsUseCase.execute(query);
    response.status(200).json({ data: result.items, meta: result.meta });
  };

  createAsset: RequestHandler = async (request, response) => {
    const { folderId } = mediaFolderAssetsParamSchema.parse(request.params);
    const body = mediaAssetUploadBodySchema.parse(request.body ?? {});
    const file = request.file;
    if (!file) {
      throw new DomainError('Choose a file to upload.', 'MEDIA_UPLOAD_INVALID');
    }
    const asset = await this.createAssetUseCase.execute(
      {
        folderId,
        fileName: file.originalname,
        title: body.title,
        alt: body.alt,
        destinationId: body.destinationId ?? null,
        tags: body.tags,
        source: body.source,
        width: body.width,
        height: body.height,
        durationSeconds: body.durationSeconds,
        data: file.buffer,
      },
      getAuthenticatedUserId(request),
    );
    response.status(201).json({ data: asset });
  };

  presignUpload: RequestHandler = async (request, response) => {
    const input = presignMediaUploadBodySchema.parse(request.body);
    response.status(200).json({ data: await this.presignUploadUseCase.execute(input) });
  };

  completeUpload: RequestHandler = async (request, response) => {
    const input = completeMediaUploadBodySchema.parse(request.body);
    response.status(201).json({
      data: await this.completeUploadUseCase.execute(input, getAuthenticatedUserId(request)),
    });
  };

  updateAsset: RequestHandler = async (request, response) => {
    const { id } = mediaAssetIdParamSchema.parse(request.params);
    const input = updateMediaAssetBodySchema.parse(request.body);
    response.status(200).json({ data: await this.updateAssetUseCase.execute(id, input) });
  };

  deleteAsset: RequestHandler = async (request, response) => {
    const { id } = mediaAssetIdParamSchema.parse(request.params);
    response.status(200).json({ data: await this.deleteAssetUseCase.execute(id) });
  };
}
