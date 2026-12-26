import type { TransportDTO, TransportListMeta } from '../../dtos/transport.dto.js';
import { toTransportDTO } from '../../mappers/transport.mapper.js';
import type {
  TransportListQuery,
  TransportRepository,
} from '../../../domain/repositories/transport.repository.js';

export interface ListTransportsResult {
  items: TransportDTO[];
  meta: TransportListMeta;
}

export class ListTransportsUseCase {
  constructor(private readonly transports: TransportRepository) {}

  async execute(query: TransportListQuery): Promise<ListTransportsResult> {
    const { items, total } = await this.transports.list(query);
    return {
      items: items.map(toTransportDTO),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}
