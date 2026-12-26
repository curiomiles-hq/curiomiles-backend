import type { TransportDTO } from '../dtos/transport.dto.js';
import type { Transport } from '../../domain/entities/transport.entity.js';

export function toTransportDTO(transport: Transport): TransportDTO {
  const props = transport.toProps();
  return {
    id: props.id,
    name: props.name,
    kind: props.kind,
    drivenBy: props.drivenBy,
    capacity: props.capacity,
    description: props.description,
    photoUrl: props.photoUrl,
  };
}
