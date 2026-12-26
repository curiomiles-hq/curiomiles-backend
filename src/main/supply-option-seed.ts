import type { IdGenerator } from '../application/ports/id-generator.port.js';
import {
  SupplyOption,
  type SupplyOptionCategory,
} from '../domain/entities/supply-option.entity.js';
import type { SupplyOptionRepository } from '../domain/repositories/supply-option.repository.js';

export const SUPPLY_OPTION_SEEDS: Record<SupplyOptionCategory, string[]> = {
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
  transport_kind: ['Group Vehicle', 'Car', 'Bike'],
  transport_driven_by: ['Driver', 'Self'],
  activity_category: [
    'Sightseeing',
    'Excursion',
    'Adventure',
    'Experience',
    'Culture',
    'Food',
    'Nightlife',
    'Theme Park',
    'Trek',
    'Wildlife',
    'Wellness',
  ],
};

export function supplyOptionKey(category: SupplyOptionCategory, name: string): string {
  return `${category}:${name.trim().toLowerCase()}`;
}

export async function seedSupplyOptions(
  repository: SupplyOptionRepository,
  idGenerator: IdGenerator,
): Promise<Map<string, SupplyOption>> {
  const options = new Map<string, SupplyOption>();

  for (const [category, names] of Object.entries(SUPPLY_OPTION_SEEDS) as Array<
    [SupplyOptionCategory, string[]]
  >) {
    for (const name of names) {
      const option = await ensureSupplyOption(repository, idGenerator, options, category, name);
      options.set(supplyOptionKey(category, option.name), option);
    }
  }

  return options;
}

export async function ensureSupplyOption(
  repository: SupplyOptionRepository,
  idGenerator: IdGenerator,
  options: Map<string, SupplyOption>,
  category: SupplyOptionCategory,
  name: string,
): Promise<SupplyOption> {
  const key = supplyOptionKey(category, name);
  const cached = options.get(key);
  if (cached) {
    return cached;
  }

  const existing = await repository.findByName(category, name);
  const option =
    existing ??
    (await repository.save(SupplyOption.create({ category, name }, idGenerator.generate())));
  options.set(key, option);
  return option;
}
