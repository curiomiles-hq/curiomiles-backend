import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import type { DestinationCategoryDTO } from '../../dtos/destination.dto.js';
import {
  DestinationCategory,
  type DestinationCategoryInput,
  type DestinationCategoryUpdateInput,
} from '../../../domain/entities/destination-category.entity.js';
import type { DestinationCategoryRepository } from '../../../domain/repositories/destination-category.repository.js';
import type { AuditLogRepository } from '../../../domain/repositories/audit-log.repository.js';
import { toDestinationCategoryDTO } from '../../mappers/destination.mapper.js';

export class ListDestinationCategoriesUseCase {
  constructor(private readonly categories: DestinationCategoryRepository) {}

  async execute(includeInactive: boolean): Promise<{ data: DestinationCategoryDTO[] }> {
    const categories = await this.categories.list(includeInactive);
    const map = new Map(categories.map((category) => [category.id, category]));
    const sorted = [...categories].sort((left, right) => {
      const a = left.toProps();
      const b = right.toProps();
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name);
    });
    return { data: sorted.map((category) => toDestinationCategoryDTO(category, map)) };
  }
}

export class CreateDestinationCategoryUseCase {
  constructor(
    private readonly categories: DestinationCategoryRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(input: DestinationCategoryInput, actorId: string): Promise<DestinationCategoryDTO> {
    const category = DestinationCategory.create(input);
    const props = category.toProps();
    const existing = await this.categories.findByName(props.nameKey);
    if (existing) {
      throw new ConflictError(
        'A category with this name already exists.',
        'DESTINATION_CATEGORY_NAME_TAKEN',
      );
    }
    if (props.parentId) {
      const parent = await this.categories.findById(props.parentId);
      if (!parent) {
        throw new ValidationError(
          'Choose a valid parent category.',
          'DESTINATION_CATEGORY_PARENT_INVALID',
        );
      }
    }
    const saved = await this.categories.save(category);
    await this.auditLogs.create({
      actorId,
      action: 'destination_category.created',
      entityType: 'destination_category',
      entityId: saved.id,
      summary: `Created destination category "${saved.toProps().name}"`,
      metadata: { parentId: saved.toProps().parentId },
    });
    const all = await this.categories.list(true);
    return toDestinationCategoryDTO(saved, new Map(all.map((item) => [item.id, item])));
  }
}

export class UpdateDestinationCategoryUseCase {
  constructor(
    private readonly categories: DestinationCategoryRepository,
    private readonly auditLogs: AuditLogRepository,
  ) {}

  async execute(
    id: string,
    input: DestinationCategoryUpdateInput,
    actorId: string,
  ): Promise<DestinationCategoryDTO> {
    const existing = await this.categories.findById(id);
    if (!existing) {
      throw new NotFoundError('Destination category not found.', 'DESTINATION_CATEGORY_NOT_FOUND');
    }
    const existingProps = existing.toProps();
    const updated = DestinationCategory.update(existingProps, input);
    const nextProps = updated.toProps();
    if (nextProps.nameKey !== existingProps.nameKey) {
      const duplicate = await this.categories.findByName(nextProps.nameKey);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(
          'A category with this name already exists.',
          'DESTINATION_CATEGORY_NAME_TAKEN',
        );
      }
    }
    const all = await this.categories.list(true);
    const byId = new Map(all.map((item) => [item.id, item]));
    if (nextProps.parentId) {
      const parent = byId.get(nextProps.parentId);
      if (!parent) {
        throw new ValidationError(
          'Choose a valid parent category.',
          'DESTINATION_CATEGORY_PARENT_INVALID',
        );
      }
      let cursor: string | null = nextProps.parentId;
      const visited = new Set<string>();
      while (cursor) {
        if (cursor === id) {
          throw new ValidationError(
            'A category cannot be moved under itself.',
            'DESTINATION_CATEGORY_CYCLE',
          );
        }
        if (visited.has(cursor)) break;
        visited.add(cursor);
        cursor = byId.get(cursor)?.toProps().parentId ?? null;
      }
    }
    const saved = await this.categories.save(updated);
    await this.auditLogs.create({
      actorId,
      action: 'destination_category.updated',
      entityType: 'destination_category',
      entityId: saved.id,
      summary: `Updated destination category "${saved.toProps().name}"`,
      metadata: { isActive: saved.toProps().isActive },
    });
    const nextAll = await this.categories.list(true);
    return toDestinationCategoryDTO(saved, new Map(nextAll.map((item) => [item.id, item])));
  }
}
