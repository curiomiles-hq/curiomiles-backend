import type { ActivityDTO, ActivityListMeta } from '../../dtos/activity.dto.js';
import { toActivityDTO } from '../../mappers/activity.mapper.js';
import type {
  ActivityListQuery,
  ActivityRepository,
} from '../../../domain/repositories/activity.repository.js';

export interface ListActivitiesResult {
  items: ActivityDTO[];
  meta: ActivityListMeta;
}

export class ListActivitiesUseCase {
  constructor(private readonly activities: ActivityRepository) {}

  async execute(query: ActivityListQuery): Promise<ListActivitiesResult> {
    const { items, total, facets } = await this.activities.list(query);
    return {
      items: items.map(toActivityDTO),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        facets: {
          destinations: [...facets.destinations].sort((left, right) => left.localeCompare(right)),
        },
      },
    };
  }
}
