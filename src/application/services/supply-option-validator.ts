import { ValidationError } from '../errors/application.error.js';
import type { ActivityInput } from '../../domain/entities/activity.entity.js';
import type { StayInput } from '../../domain/entities/stay.entity.js';
import type { TransportInput } from '../../domain/entities/transport.entity.js';
import type {
  SupplyOption,
  SupplyOptionCategory,
} from '../../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../../domain/repositories/supply-option.repository.js';

interface OptionReference {
  id: string;
  category: SupplyOptionCategory;
  message: string;
  code: string;
}

async function resolveReferences(
  options: SupplyOptionRepository,
  references: OptionReference[],
): Promise<Map<string, SupplyOption>> {
  const ids = Array.from(new Set(references.map((reference) => reference.id)));
  const found = await options.findByIds(ids);
  const byId = new Map(found.map((option) => [option.id, option]));

  for (const reference of references) {
    const option = byId.get(reference.id);
    if (!option || option.category !== reference.category) {
      throw new ValidationError(reference.message, reference.code);
    }
  }

  return byId;
}

type StayOptionReferences = Pick<
  StayInput,
  'typeId' | 'hotelCategoryId' | 'roomOptionIds' | 'amenityIds'
>;

export async function resolveStayOptions(
  options: SupplyOptionRepository,
  input: StayOptionReferences,
): Promise<Map<string, SupplyOption>> {
  const references: OptionReference[] = [
    {
      id: input.typeId,
      category: 'stay_type',
      message: 'Choose a valid stay type.',
      code: 'STAY_TYPE_INVALID',
    },
    {
      id: input.hotelCategoryId,
      category: 'hotel_category',
      message: 'Choose a valid hotel category.',
      code: 'STAY_HOTEL_CATEGORY_INVALID',
    },
    ...input.roomOptionIds.map((id) => ({
      id,
      category: 'room_option' as const,
      message: 'Choose valid room options.',
      code: 'STAY_ROOM_OPTION_INVALID',
    })),
    ...input.amenityIds.map((id) => ({
      id,
      category: 'amenity' as const,
      message: 'Choose valid amenities.',
      code: 'STAY_AMENITY_INVALID',
    })),
  ];

  return resolveReferences(options, references);
}

type TransportOptionReferences = Pick<TransportInput, 'kindId' | 'drivenById'>;

export async function resolveTransportOptions(
  options: SupplyOptionRepository,
  input: TransportOptionReferences,
): Promise<Map<string, SupplyOption>> {
  return resolveReferences(options, [
    {
      id: input.kindId,
      category: 'transport_kind',
      message: 'Choose a valid transport kind.',
      code: 'TRANSPORT_KIND_INVALID',
    },
    {
      id: input.drivenById,
      category: 'transport_driven_by',
      message: 'Choose a valid driven by option.',
      code: 'TRANSPORT_DRIVEN_BY_INVALID',
    },
  ]);
}

type ActivityOptionReferences = Pick<ActivityInput, 'categoryId'>;

export async function resolveActivityOptions(
  options: SupplyOptionRepository,
  input: ActivityOptionReferences,
): Promise<Map<string, SupplyOption>> {
  return resolveReferences(options, [
    {
      id: input.categoryId,
      category: 'activity_category',
      message: 'Choose a valid activity category.',
      code: 'ACTIVITY_CATEGORY_INVALID',
    },
  ]);
}
