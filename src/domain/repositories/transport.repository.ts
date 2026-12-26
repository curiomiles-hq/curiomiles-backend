import type { Transport, TransportDrivenBy, TransportKind } from '../entities/transport.entity.js';

export interface TransportListQuery {
  page: number;
  limit: number;
  q?: string;
  kind?: TransportKind;
  drivenBy?: TransportDrivenBy;
}

export interface TransportListPage {
  items: Transport[];
  total: number;
}

export interface TransportRepository {
  list(query: TransportListQuery): Promise<TransportListPage>;
  findById(id: string): Promise<Transport | null>;
  save(transport: Transport): Promise<Transport>;
}
