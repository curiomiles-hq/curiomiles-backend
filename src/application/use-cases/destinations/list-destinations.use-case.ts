import type { DestinationStatus } from '../../../domain/entities/destination.entity.js';
import type {
  DestinationFilters,
  DestinationRepository,
} from '../../../domain/repositories/destination.repository.js';
import type { DestinationDTO } from '../../dtos/destination.dto.js';
import { toDestinationDTO } from '../../mappers/destination.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ListDestinationsInput {
  country?: string;
  region?: string;
  subregion?: string;
  city?: string;
  tag?: string;
  status?: DestinationStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export class ListDestinationsUseCase {
  constructor(private readonly destinations: DestinationRepository) {}

  async execute(input: ListDestinationsInput = {}): Promise<Paginated<DestinationDTO>> {
    const { page, limit } = normalizePagination(input);

    const filters: DestinationFilters = {
      countryId: input.country,
      regionId: input.region,
      subregionId: input.subregion,
      cityId: input.city,
      tag: input.tag,
      status: input.status,
      search: input.search,
    };

    const { items, total } = await this.destinations.list(filters, { page, limit });

    return toPaginated(items.map(toDestinationDTO), total, page, limit);
  }
}
