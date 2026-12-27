import { DomainError } from '../errors/domain.error.js';

export interface DestinationCategoryProps {
  id: string;
  name: string;
  nameKey: string;
  parentId: string | null;
  description: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DestinationCategoryInput {
  name: string;
  parentId?: string | null;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

export interface DestinationCategoryUpdateInput {
  name?: string;
  parentId?: string | null;
  description?: string;
  isActive?: boolean;
  sortOrder?: number;
}

function normalizeName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 80) {
    throw new DomainError(
      'Category name must be between 1 and 80 characters.',
      'DESTINATION_CATEGORY_NAME_INVALID',
    );
  }
  return trimmed;
}

function normalizeParentId(parentId: unknown): string | null {
  if (parentId === null || parentId === undefined) return null;
  const trimmed = typeof parentId === 'string' ? parentId.trim() : '';
  if (trimmed.length > 100) {
    throw new DomainError('Category parent is invalid.', 'DESTINATION_CATEGORY_PARENT_INVALID');
  }
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeDescription(description: unknown): string {
  const trimmed = typeof description === 'string' ? description.trim() : '';
  if (trimmed.length > 500) {
    throw new DomainError(
      'Category description must be 500 characters or fewer.',
      'DESTINATION_CATEGORY_DESCRIPTION_INVALID',
    );
  }
  return trimmed;
}

function normalizeSortOrder(sortOrder: unknown): number {
  if (sortOrder === undefined) return 0;
  if (typeof sortOrder !== 'number' || !Number.isInteger(sortOrder)) {
    throw new DomainError(
      'Category sort order must be a whole number.',
      'DESTINATION_CATEGORY_SORT_INVALID',
    );
  }
  return sortOrder;
}

export class DestinationCategory {
  private constructor(private readonly props: DestinationCategoryProps) {}

  static create(input: DestinationCategoryInput): DestinationCategory {
    const name = normalizeName(input.name);
    const now = new Date().toISOString();
    return new DestinationCategory({
      id: '',
      name,
      nameKey: name.toLowerCase(),
      parentId: normalizeParentId(input.parentId),
      description: normalizeDescription(input.description),
      isActive: input.isActive ?? true,
      sortOrder: normalizeSortOrder(input.sortOrder),
      createdAt: now,
      updatedAt: now,
    });
  }

  static update(
    existing: DestinationCategoryProps,
    changes: DestinationCategoryUpdateInput,
  ): DestinationCategory {
    const name = changes.name === undefined ? existing.name : normalizeName(changes.name);
    const parentId =
      changes.parentId === undefined ? existing.parentId : normalizeParentId(changes.parentId);
    if (parentId !== null && parentId === existing.id) {
      throw new DomainError(
        'A category cannot be its own parent.',
        'DESTINATION_CATEGORY_PARENT_INVALID',
      );
    }
    const isActive = changes.isActive === undefined ? existing.isActive : changes.isActive;
    if (typeof isActive !== 'boolean') {
      throw new DomainError(
        'Category active flag is invalid.',
        'DESTINATION_CATEGORY_ACTIVE_INVALID',
      );
    }
    return new DestinationCategory({
      ...existing,
      name,
      nameKey: name.toLowerCase(),
      parentId,
      description:
        changes.description === undefined
          ? existing.description
          : normalizeDescription(changes.description),
      isActive,
      sortOrder:
        changes.sortOrder === undefined
          ? existing.sortOrder
          : normalizeSortOrder(changes.sortOrder),
      updatedAt: new Date().toISOString(),
    });
  }

  static restore(props: DestinationCategoryProps): DestinationCategory {
    return new DestinationCategory({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): DestinationCategoryProps {
    return { ...this.props };
  }
}
