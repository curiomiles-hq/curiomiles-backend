import type { TransportDrivenBy, TransportKind } from '../../domain/entities/transport.entity.js';

export interface TransportDTO {
  id: string;
  name: string;
  kind: TransportKind;
  drivenBy: TransportDrivenBy;
  capacity: number;
  description: string;
  photoUrl: string;
}

export interface TransportListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
