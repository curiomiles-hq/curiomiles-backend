import type { RequestHandler } from 'express';
import multer from 'multer';
import { DomainError } from '../../../domain/errors/domain.error.js';

export function createMediaUploadMiddleware(maxBytes: number): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
  }).single('file');
  const maxMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));

  return (request, response, next) => {
    upload(request, response, (error: unknown) => {
      if (!error) {
        next();
        return;
      }
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          next(new DomainError(`File must be ${maxMb} MB or smaller.`, 'MEDIA_ASSET_SIZE_INVALID'));
          return;
        }
        next(new DomainError('Upload a single image file.', 'MEDIA_UPLOAD_INVALID'));
        return;
      }
      next(error);
    });
  };
}
