import { Transport } from '../../../../domain/entities/transport.entity.js';

export interface TransportRecord {
  id: string;
  name: string;
  kindId?: string;
  drivenById?: string;
  capacity: number;
  description?: string;
  photoUrl?: string;
}

export function toTransportEntity(record: TransportRecord): Transport {
  return Transport.restore({
    id: record.id,
    name: record.name,
    kindId: record.kindId ?? '',
    drivenById: record.drivenById ?? '',
    capacity: record.capacity,
    description: record.description ?? '',
    photoUrl: record.photoUrl ?? '',
  });
}
