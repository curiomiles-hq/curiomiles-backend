import { ValidationError } from '../errors/application.error.js';
import type { StayInput } from '../../domain/entities/stay.entity.js';
import type { StayOption, StayOptionCategory } from '../../domain/entities/stay-option.entity.js';
import type { StayOptionRepository } from '../../domain/repositories/stay-option.repository.js';

type StayOptionReferences = Pick<
  StayInput,
  'typeId' | 'hotelCategoryId' | 'roomOptionIds' | 'amenityIds'
>;

export async function resolveStayOptions(
  options: StayOptionRepository,
  input: StayOptionReferences,
): Promise<Map<string, StayOption>> {
  const ids = Array.from(
    new Set([input.typeId, input.hotelCategoryId, ...input.roomOptionIds, ...input.amenityIds]),
  );
  const found = await options.findByIds(ids);
  const byId = new Map(found.map((option) => [option.id, option]));

  const requireOption = (
    id: string,
    category: StayOptionCategory,
    message: string,
    code: string,
  ) => {
    const option = byId.get(id);
    if (!option || option.category !== category) {
      throw new ValidationError(message, code);
    }
  };

  requireOption(input.typeId, 'stay_type', 'Choose a valid stay type.', 'STAY_TYPE_INVALID');
  requireOption(
    input.hotelCategoryId,
    'hotel_category',
    'Choose a valid hotel category.',
    'STAY_HOTEL_CATEGORY_INVALID',
  );
  for (const id of input.roomOptionIds) {
    requireOption(id, 'room_option', 'Choose valid room options.', 'STAY_ROOM_OPTION_INVALID');
  }
  for (const id of input.amenityIds) {
    requireOption(id, 'amenity', 'Choose valid amenities.', 'STAY_AMENITY_INVALID');
  }

  return byId;
}
