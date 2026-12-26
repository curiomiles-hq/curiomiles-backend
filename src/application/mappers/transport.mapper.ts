import type { SupplyOptionRefDTO } from '../dtos/supply-option.dto.js';
import type { TransportDTO } from '../dtos/transport.dto.js';
import type { Transport } from '../../domain/entities/transport.entity.js';
import type { SupplyOption } from '../../domain/entities/supply-option.entity.js';

export function toTransportDTO(
  transport: Transport,
  optionsById: Map<string, SupplyOption>,
): TransportDTO {
  const props = transport.toProps();
  const toRef = (id: string): SupplyOptionRefDTO => ({
    id,
    name: optionsById.get(id)?.name ?? 'Unknown',
  });

  return {
    id: props.id,
    name: props.name,
    kind: toRef(props.kindId),
    drivenBy: toRef(props.drivenById),
    capacity: props.capacity,
    description: props.description,
    photoUrl: props.photoUrl,
  };
}
