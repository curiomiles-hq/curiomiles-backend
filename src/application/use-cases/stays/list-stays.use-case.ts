import type { StayDTO, StayListMeta } from '../../dtos/stay.dto.js';
import { toStayDTO } from '../../mappers/stay.mapper.js';
import type {
  StayListQuery,
  StayRepository,
} from '../../../domain/repositories/stay.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export interface ListStaysResult {
  items: StayDTO[];
  meta: StayListMeta;
}

export class ListStaysUseCase {
  constructor(
    private readonly stays: StayRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(query: StayListQuery): Promise<ListStaysResult> {
    const [{ items, total, facets }, optionList] = await Promise.all([
      this.stays.list(query),
      this.options.listAll(),
    ]);
    const optionsById = new Map(optionList.map((option) => [option.id, option]));

    return {
      items: items.map((stay) => toStayDTO(stay, optionsById)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        facets: {
          destinations: [...facets.destinations].sort((left, right) => left.localeCompare(right)),
          locations: [...facets.locations].sort((left, right) => left.localeCompare(right)),
        },
      },
    };
  }
}
