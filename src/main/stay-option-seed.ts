import type { IdGenerator } from '../application/ports/id-generator.port.js';
import { StayOption, type StayOptionCategory } from '../domain/entities/stay-option.entity.js';
import type { StayOptionRepository } from '../domain/repositories/stay-option.repository.js';

export const STAY_OPTION_SEEDS: Record<StayOptionCategory, string[]> = {
  stay_type: ['Hotel', 'Hostel', 'Camp', 'Homestay', 'Resort', 'Villa'],
  hotel_category: ['Budget', 'Standard', 'Premium'],
  room_option: [
    'Single Sharing',
    'Double Sharing',
    'Triple Sharing',
    '4 Bed Dorm',
    '6 Bed Dorm',
    '8 Bed Dorm',
    '10 Bed Dorm',
    '12 Bed Dorm',
  ],
  amenity: [
    'Wifi',
    'Breakfast',
    'Lift',
    'Pool',
    'Gym',
    'Spa',
    'Parking',
    'Restaurant',
    'Room Heater',
    'Hot Water',
    'PickUp/Drop',
    'Bonfire',
    'Common Kitchen',
    'Oxygen Cylinder',
    'Yoga Deck',
    'River View Deck',
    'Ski Storage',
    'Fireplace',
  ],
};

export function stayOptionKey(category: StayOptionCategory, name: string): string {
  return `${category}:${name.trim().toLowerCase()}`;
}

export async function seedStayOptions(
  repository: StayOptionRepository,
  idGenerator: IdGenerator,
): Promise<Map<string, StayOption>> {
  const options = new Map<string, StayOption>();

  for (const [category, names] of Object.entries(STAY_OPTION_SEEDS) as Array<
    [StayOptionCategory, string[]]
  >) {
    for (const name of names) {
      const option = await ensureStayOption(repository, idGenerator, options, category, name);
      options.set(stayOptionKey(category, option.name), option);
    }
  }

  return options;
}

export async function ensureStayOption(
  repository: StayOptionRepository,
  idGenerator: IdGenerator,
  options: Map<string, StayOption>,
  category: StayOptionCategory,
  name: string,
): Promise<StayOption> {
  const key = stayOptionKey(category, name);
  const cached = options.get(key);
  if (cached) {
    return cached;
  }

  const existing = await repository.findByName(category, name);
  const option =
    existing ??
    (await repository.save(StayOption.create({ category, name }, idGenerator.generate())));
  options.set(key, option);
  return option;
}
