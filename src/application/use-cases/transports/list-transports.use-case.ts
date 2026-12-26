import type { TransportDTO, TransportListMeta } from '../../dtos/transport.dto.js';
import { toTransportDTO } from '../../mappers/transport.mapper.js';
import type {
  TransportListQuery,
  TransportRepository,
} from '../../../domain/repositories/transport.repository.js';
import type { SupplyOptionRepository } from '../../../domain/repositories/supply-option.repository.js';

export interface ListTransportsResult {
  items: TransportDTO[];
  meta: TransportListMeta;
}

export class ListTransportsUseCase {
  constructor(
    private readonly transports: TransportRepository,
    private readonly options: SupplyOptionRepository,
  ) {}

  async execute(query: TransportListQuery): Promise<ListTransportsResult> {
    const [{ items, total }, optionList] = await Promise.all([
      this.transports.list(query),
      this.options.listAll(),
    ]);
    const optionsById = new Map(optionList.map((option) => [option.id, option]));

    return {
      items: items.map((transport) => toTransportDTO(transport, optionsById)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }
}
