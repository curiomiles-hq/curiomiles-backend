import { Router, type RequestHandler } from 'express';
import type { MediaController } from '../controllers/media.controller.js';
import type { PermissionMiddlewareFactory } from './geo.routes.js';

export function createMediaRouter(
  controller: MediaController,
  requirePermission: PermissionMiddlewareFactory,
  uploadSingleFile: RequestHandler,
): Router {
  const router = Router();
  const canManageMedia = requirePermission('media.manage');

  router.get('/config', canManageMedia, controller.config);
  router.get('/tags', canManageMedia, controller.listTags);
  router.post('/uploads/presign', canManageMedia, controller.presignUpload);
  router.post('/uploads/complete', canManageMedia, controller.completeUpload);
  router.get('/folders', canManageMedia, controller.listFolders);
  router.post('/folders', canManageMedia, controller.createFolder);
  router.patch('/folders/:id', canManageMedia, controller.updateFolder);
  router.delete('/folders/:id', canManageMedia, controller.deleteFolder);
  router.get('/assets', canManageMedia, controller.listAssets);
  router.post(
    '/folders/:folderId/assets',
    canManageMedia,
    uploadSingleFile,
    controller.createAsset,
  );
  router.patch('/assets/:id', canManageMedia, controller.updateAsset);
  router.delete('/assets/:id', canManageMedia, controller.deleteAsset);

  return router;
}
