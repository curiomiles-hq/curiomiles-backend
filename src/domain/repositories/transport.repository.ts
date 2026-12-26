import type { Transport } from '../entities/transport.entity.js';

export interface TransportListQuery {
  page: number;
  limit: number;
  q?: string;
  kindId?: string;
  drivenById?: string;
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
