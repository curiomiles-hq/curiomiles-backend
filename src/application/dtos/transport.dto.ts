import type { SupplyOptionRefDTO } from './supply-option.dto.js';

export interface TransportDTO {
  id: string;
  name: string;
  kind: SupplyOptionRefDTO;
  drivenBy: SupplyOptionRefDTO;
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
