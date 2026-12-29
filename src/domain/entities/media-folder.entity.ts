import { DomainError } from '../errors/domain.error.js';

export interface MediaFolderProps {
  id: string;
  name: string;
  nameKey: string;
  description: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface MediaFolderInput {
  name: string;
  description?: string;
}

export interface MediaFolderUpdateInput {
  name?: string;
  description?: string;
}

function normalizeName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 80) {
    throw new DomainError(
      'Folder name must be between 1 and 80 characters.',
      'MEDIA_FOLDER_NAME_INVALID',
    );
  }
  return name;
}

function normalizeDescription(value: unknown): string {
  const description = typeof value === 'string' ? value.trim() : '';
  if (description.length > 500) {
    throw new DomainError(
      'Folder description must be 500 characters or fewer.',
      'MEDIA_FOLDER_DESCRIPTION_INVALID',
    );
  }
  return description;
}

export class MediaFolder {
  private constructor(private readonly props: MediaFolderProps) {}

  static create(input: MediaFolderInput, actorId: string): MediaFolder {
    const name = normalizeName(input.name);
    const now = new Date().toISOString();
    return new MediaFolder({
      id: '',
      name,
      nameKey: name.toLowerCase(),
      description: normalizeDescription(input.description),
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    });
  }

  static update(existing: MediaFolderProps, changes: MediaFolderUpdateInput): MediaFolder {
    const name = changes.name === undefined ? existing.name : normalizeName(changes.name);
    return new MediaFolder({
      ...existing,
      name,
      nameKey: name.toLowerCase(),
      description:
        changes.description === undefined
          ? existing.description
          : normalizeDescription(changes.description),
      updatedAt: new Date().toISOString(),
    });
  }

  static restore(props: MediaFolderProps): MediaFolder {
    return new MediaFolder({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): MediaFolderProps {
    return { ...this.props };
  }
}
