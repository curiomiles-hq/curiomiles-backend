import type { StayOptionDTO } from '../dtos/stay-option.dto.js';
import type { StayOption } from '../../domain/entities/stay-option.entity.js';

export function toStayOptionDTO(option: StayOption): StayOptionDTO {
  return { id: option.id, name: option.name };
}
