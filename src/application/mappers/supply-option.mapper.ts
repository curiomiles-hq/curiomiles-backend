import type { SupplyOptionDTO, SupplyOptionRefDTO } from '../dtos/supply-option.dto.js';
import type { SupplyOption } from '../../domain/entities/supply-option.entity.js';

export function toSupplyOptionDTO(option: SupplyOption): SupplyOptionDTO {
  return { id: option.id, category: option.category, name: option.name };
}

export function toSupplyOptionRefDTO(option: SupplyOption): SupplyOptionRefDTO {
  return { id: option.id, name: option.name };
}
