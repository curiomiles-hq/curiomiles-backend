import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

import type {
  MediaStoragePort,
  MediaStorageUploadInput,
} from '../../application/ports/media-storage.port.js';

/** Development/test storage driver that writes files under a local directory. */
export class LocalMediaStorageAdapter implements MediaStoragePort {
  readonly directory: string;

  constructor(
    baseDir: string,
    private readonly publicPrefix = 'http://localhost:4000/api/v1/media/files',
  ) {
    this.directory = resolve(baseDir);
  }

  private resolveKey(key: string): string {
    const target = resolve(this.directory, key);
    if (target !== this.directory && !target.startsWith(`${this.directory}${sep}`)) {
      throw new Error(`Invalid media storage key: ${key}`);
    }
    return target;
  }

  async uploadObject(input: MediaStorageUploadInput): Promise<void> {
    const target = this.resolveKey(input.key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, input.body);
  }

  async deleteObjects(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => rm(this.resolveKey(key), { force: true })));
  }

  publicUrl(key: string): string {
    const encodedKey = key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    return `${this.publicPrefix}/${encodedKey}`;
  }
}
