import type { ActivityDTO, ActivityListMeta } from '../../dtos/activity.dto.js';
import { toActivityDTO } from '../../mappers/activity.mapper.js';
import type {
  ActivityListQuery,
  ActivityRepository,
} from '../../../domain/repositories/activity.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export interface ListActivitiesResult {
  items: ActivityDTO[];
  meta: ActivityListMeta;
}

export class ListActivitiesUseCase {
  constructor(
    private readonly activities: ActivityRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(query: ActivityListQuery): Promise<ListActivitiesResult> {
    const [{ items, total, facets }, optionList] = await Promise.all([
      this.activities.list(query),
      this.options.listAll(),
    ]);
    const optionsById = new Map(optionList.map((option) => [option.id, option]));

    return {
      items: items.map((activity) => toActivityDTO(activity, optionsById)),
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
