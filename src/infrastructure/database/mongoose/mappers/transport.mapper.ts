import { Transport } from '../../../../domain/entities/transport.entity.js';
import { toIdString, type MongooseId } from '../object-id.js';

export interface TransportRecord {
  _id: MongooseId;
  name: string;
  kindId?: string;
  drivenById?: string;
  capacity: number;
  description?: string;
  photoUrl?: string;
}

export function toTransportEntity(record: TransportRecord): Transport {
  return Transport.restore({
    id: toIdString(record._id),
    name: record.name,
    kindId: record.kindId ?? '',
    drivenById: record.drivenById ?? '',
    capacity: record.capacity,
    description: record.description ?? '',
    photoUrl: record.photoUrl ?? '',
  });
}
