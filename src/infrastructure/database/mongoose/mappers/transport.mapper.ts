import {
  Transport,
  type TransportDrivenBy,
  type TransportKind,
} from '../../../../domain/entities/transport.entity.js';

export interface TransportRecord {
  id: string;
  name: string;
  kind: string;
  drivenBy: string;
  capacity: number;
  description?: string;
  photoUrl?: string;
}

export function toTransportEntity(record: TransportRecord): Transport {
  return Transport.restore({
    id: record.id,
    name: record.name,
    kind: record.kind as TransportKind,
    drivenBy: record.drivenBy as TransportDrivenBy,
    capacity: record.capacity,
    description: record.description ?? '',
    photoUrl: record.photoUrl ?? '',
  });
}
