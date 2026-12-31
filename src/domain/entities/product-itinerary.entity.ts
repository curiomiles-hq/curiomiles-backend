import { DomainError } from '../errors/domain.error.js';
import type { ProductPackageTier } from './product.entity.js';

export const PRODUCT_ITINERARY_START_END_TYPES = [
  'starts_day_1',
  'starts_day_1_end_day',
  'overnight_start_end_day',
  'overnight_start',
] as const;
export type ProductItineraryStartEndType = (typeof PRODUCT_ITINERARY_START_END_TYPES)[number];

export const PRODUCT_ITINERARY_DAY_KINDS = ['start', 'day', 'end'] as const;
export type ProductItineraryDayKind = (typeof PRODUCT_ITINERARY_DAY_KINDS)[number];

export const PRODUCT_TRANSFER_MODES = ['airways', 'waterways', 'railways', 'roadways'] as const;
export type ProductTransferMode = (typeof PRODUCT_TRANSFER_MODES)[number];

export const PRODUCT_MEAL_TYPES = ['breakfast', 'lunch', 'dinner'] as const;
export type ProductMealType = (typeof PRODUCT_MEAL_TYPES)[number];

export const PRODUCT_ITINERARY_ITEM_TYPES = [
  'stay',
  'transfer',
  'activity',
  'note',
  'meals',
] as const;
export type ProductItineraryItemType = (typeof PRODUCT_ITINERARY_ITEM_TYPES)[number];

export const PRODUCT_ITINERARY_TIERS: readonly ProductPackageTier[] = [
  'budget',
  'standard',
  'premium',
];

export interface ProductItineraryTransfer {
  startDestinationId: string;
  startName: string;
  endDestinationId: string;
  endName: string;
  mode: ProductTransferMode;
}

export interface ProductItineraryStayItem {
  type: 'stay';
  stayId: string;
}

export interface ProductItineraryTransferItem extends ProductItineraryTransfer {
  type: 'transfer';
}

export interface ProductItineraryActivityItem {
  type: 'activity';
  activityId: string;
  leisure: boolean;
}

export interface ProductItineraryNoteItem {
  type: 'note';
  note: string;
}

export interface ProductItineraryMealsItem {
  type: 'meals';
  meals: ProductMealType[];
}

export type ProductItineraryItem =
  | ProductItineraryStayItem
  | ProductItineraryTransferItem
  | ProductItineraryActivityItem
  | ProductItineraryNoteItem
  | ProductItineraryMealsItem;

export interface ProductItineraryTierContent {
  items: ProductItineraryItem[];
}

export type ProductItineraryTiers = Record<ProductPackageTier, ProductItineraryTierContent>;

export interface ProductItineraryDay {
  kind: ProductItineraryDayKind;
  dayNumber: number | null;
  title: string;
  overnightDestinationId: string | null;
  description: string;
  tiers: ProductItineraryTiers;
}

export interface ProductItinerary {
  startEndType: ProductItineraryStartEndType;
  days: ProductItineraryDay[];
}

export interface ProductItineraryItemInput {
  type: string;
  [key: string]: unknown;
}

export interface ProductItineraryTierContentInput {
  items?: ProductItineraryItemInput[];
}

export interface ProductItineraryDayInput {
  kind: string;
  dayNumber?: number | null;
  title: string;
  overnightDestinationId?: string | null;
  description?: string;
  tiers?: Partial<Record<ProductPackageTier, ProductItineraryTierContentInput>>;
}

export interface ProductItineraryInput {
  startEndType: string;
  days: ProductItineraryDayInput[];
}

function emptyTierContent(): ProductItineraryTierContent {
  return { items: [] };
}

function emptyTiers(): ProductItineraryTiers {
  return {
    budget: emptyTierContent(),
    standard: emptyTierContent(),
    premium: emptyTierContent(),
  };
}

function cloneItineraryItem(item: ProductItineraryItem): ProductItineraryItem {
  if (item.type === 'meals') {
    return { type: 'meals', meals: [...item.meals] };
  }
  return { ...item };
}

function cloneTierContent(content: ProductItineraryTierContent): ProductItineraryTierContent {
  return { items: content.items.map(cloneItineraryItem) };
}

export function cloneProductItinerary(itinerary: ProductItinerary): ProductItinerary {
  return {
    startEndType: itinerary.startEndType,
    days: itinerary.days.map((day) => ({
      kind: day.kind,
      dayNumber: day.dayNumber,
      title: day.title,
      overnightDestinationId: day.overnightDestinationId,
      description: day.description,
      tiers: {
        budget: cloneTierContent(day.tiers.budget),
        standard: cloneTierContent(day.tiers.standard),
        premium: cloneTierContent(day.tiers.premium),
      },
    })),
  };
}

function hasOvernightStart(type: ProductItineraryStartEndType): boolean {
  return type === 'overnight_start' || type === 'overnight_start_end_day';
}

function hasEndDay(type: ProductItineraryStartEndType): boolean {
  return type === 'starts_day_1_end_day' || type === 'overnight_start_end_day';
}

function normalizeRequiredText(
  value: unknown,
  maxLength: number,
  code: string,
  label: string,
): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < 1 || text.length > maxLength) {
    throw new DomainError(`${label} is required (max ${maxLength} characters).`, code);
  }
  return text;
}

function normalizeOptionalText(
  value: unknown,
  maxLength: number,
  code: string,
  label: string,
): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw new DomainError(`${label} must be text.`, code);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw new DomainError(`${label} must be ${maxLength} characters or fewer.`, code);
  }
  return text;
}

function normalizeItemId(value: unknown, code: string, message: string): string {
  const id = typeof value === 'string' ? value.trim() : '';
  if (id.length < 1 || id.length > 100) {
    throw new DomainError(message, code);
  }
  return id;
}

function normalizeOptionalItemId(value: unknown, code: string, message: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new DomainError(message, code);
  }
  const id = value.trim();
  if (id.length === 0) return null;
  if (id.length > 100) {
    throw new DomainError(message, code);
  }
  return id;
}

function normalizeTransferRecord(record: Record<string, unknown>): ProductItineraryTransfer {
  const startDestinationId = normalizeItemId(
    record.startDestinationId,
    'PRODUCT_ITINERARY_TRANSFER_INVALID',
    'Choose valid start and end destinations for each transfer.',
  );
  const endDestinationId = normalizeItemId(
    record.endDestinationId,
    'PRODUCT_ITINERARY_TRANSFER_INVALID',
    'Choose valid start and end destinations for each transfer.',
  );
  const startName = normalizeRequiredText(
    record.startName,
    160,
    'PRODUCT_ITINERARY_TRANSFER_INVALID',
    'Transfer start name',
  );
  const endName = normalizeRequiredText(
    record.endName,
    160,
    'PRODUCT_ITINERARY_TRANSFER_INVALID',
    'Transfer end name',
  );
  const mode = typeof record.mode === 'string' ? record.mode.trim().toLowerCase() : '';
  if (!PRODUCT_TRANSFER_MODES.includes(mode as ProductTransferMode)) {
    throw new DomainError(
      'Choose a valid transfer mode (Airways, Waterways, Railways, or Roadways).',
      'PRODUCT_ITINERARY_TRANSFER_INVALID',
    );
  }
  return {
    startDestinationId,
    startName,
    endDestinationId,
    endName,
    mode: mode as ProductTransferMode,
  };
}

function normalizeMealsList(value: unknown): ProductMealType[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    throw new DomainError('Meals must be a list.', 'PRODUCT_ITINERARY_MEAL_INVALID');
  }
  const selected = new Set<ProductMealType>();
  for (const raw of value) {
    const meal = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
    if (!PRODUCT_MEAL_TYPES.includes(meal as ProductMealType)) {
      throw new DomainError(
        'Choose valid meals from Breakfast, Lunch, or Dinner.',
        'PRODUCT_ITINERARY_MEAL_INVALID',
      );
    }
    selected.add(meal as ProductMealType);
  }
  return PRODUCT_MEAL_TYPES.filter((meal) => selected.has(meal));
}

function normalizeItineraryItem(raw: unknown): ProductItineraryItem {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DomainError(
      'Each itinerary item must be an object.',
      'PRODUCT_ITINERARY_ITEM_INVALID',
    );
  }
  const record = raw as Record<string, unknown>;
  const type = typeof record.type === 'string' ? record.type.trim() : '';
  if (!PRODUCT_ITINERARY_ITEM_TYPES.includes(type as ProductItineraryItemType)) {
    throw new DomainError('Choose a valid itinerary item type.', 'PRODUCT_ITINERARY_ITEM_INVALID');
  }
  switch (type as ProductItineraryItemType) {
    case 'stay':
      return {
        type: 'stay',
        stayId: normalizeItemId(
          record.stayId,
          'PRODUCT_ITINERARY_STAY_INVALID',
          'Choose a valid stay for each stay item.',
        ),
      };
    case 'transfer':
      return { type: 'transfer', ...normalizeTransferRecord(record) };
    case 'activity': {
      const leisure = record.leisure === undefined ? false : record.leisure;
      if (typeof leisure !== 'boolean') {
        throw new DomainError(
          'Activity leisure flag must be true or false.',
          'PRODUCT_ITINERARY_ACTIVITY_INVALID',
        );
      }
      return {
        type: 'activity',
        activityId: normalizeItemId(
          record.activityId,
          'PRODUCT_ITINERARY_ACTIVITY_INVALID',
          'Choose a valid activity for each activity item.',
        ),
        leisure,
      };
    }
    case 'note': {
      const note = typeof record.note === 'string' ? record.note.trim() : '';
      if (note.length < 1 || note.length > 500) {
        throw new DomainError(
          'Each note must be between 1 and 500 characters.',
          'PRODUCT_ITINERARY_NOTE_INVALID',
        );
      }
      return { type: 'note', note };
    }
    case 'meals':
      return { type: 'meals', meals: normalizeMealsList(record.meals) };
  }
}

function normalizeTierContent(value: unknown): ProductItineraryTierContent {
  if (value === undefined || value === null) return emptyTierContent();
  if (typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError(
      'Itinerary tier content must be an object.',
      'PRODUCT_ITINERARY_TIER_INVALID',
    );
  }
  const record = value as Record<string, unknown>;
  if (record.items === undefined || record.items === null) {
    return emptyTierContent();
  }
  if (!Array.isArray(record.items)) {
    throw new DomainError('Itinerary tier items must be a list.', 'PRODUCT_ITINERARY_ITEM_INVALID');
  }
  if (record.items.length > 50) {
    throw new DomainError(
      'An itinerary tier can have at most 50 items.',
      'PRODUCT_ITINERARY_ITEM_INVALID',
    );
  }
  return { items: record.items.map(normalizeItineraryItem) };
}

function normalizeTiers(value: unknown): ProductItineraryTiers {
  if (
    value !== undefined &&
    value !== null &&
    (typeof value !== 'object' || Array.isArray(value))
  ) {
    throw new DomainError(
      'Itinerary day tiers must be an object.',
      'PRODUCT_ITINERARY_TIER_INVALID',
    );
  }
  const record = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const tiers = emptyTiers();
  for (const tier of PRODUCT_ITINERARY_TIERS) {
    tiers[tier] = normalizeTierContent(record[tier]);
  }
  return tiers;
}

export function normalizeProductItinerary(value: unknown): ProductItinerary {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new DomainError('Itinerary must be an object.', 'PRODUCT_ITINERARY_INVALID');
  }
  const record = value as Record<string, unknown>;
  const startEndType = typeof record.startEndType === 'string' ? record.startEndType.trim() : '';
  if (!PRODUCT_ITINERARY_START_END_TYPES.includes(startEndType as ProductItineraryStartEndType)) {
    throw new DomainError(
      'Choose how this trip starts and ends.',
      'PRODUCT_ITINERARY_START_END_TYPE_INVALID',
    );
  }
  const type = startEndType as ProductItineraryStartEndType;
  const rawDays = record.days;
  if (!Array.isArray(rawDays)) {
    throw new DomainError('Itinerary days must be a list.', 'PRODUCT_ITINERARY_DAYS_INVALID');
  }
  if (rawDays.length === 0) {
    throw new DomainError(
      'Add at least one day to the itinerary.',
      'PRODUCT_ITINERARY_DAYS_REQUIRED',
    );
  }
  if (rawDays.length > 60) {
    throw new DomainError(
      'Itinerary can have at most 60 entries.',
      'PRODUCT_ITINERARY_DAYS_INVALID',
    );
  }

  const days: ProductItineraryDay[] = rawDays.map((rawDay) => {
    if (!rawDay || typeof rawDay !== 'object' || Array.isArray(rawDay)) {
      throw new DomainError(
        'Each itinerary day must be an object.',
        'PRODUCT_ITINERARY_DAY_INVALID',
      );
    }
    const dayRecord = rawDay as Record<string, unknown>;
    const kind = typeof dayRecord.kind === 'string' ? dayRecord.kind.trim() : '';
    if (!PRODUCT_ITINERARY_DAY_KINDS.includes(kind as ProductItineraryDayKind)) {
      throw new DomainError('Choose a valid itinerary day kind.', 'PRODUCT_ITINERARY_DAY_INVALID');
    }
    const dayKind = kind as ProductItineraryDayKind;
    let dayNumber: number | null = null;
    if (dayKind === 'day') {
      if (
        typeof dayRecord.dayNumber !== 'number' ||
        !Number.isInteger(dayRecord.dayNumber) ||
        dayRecord.dayNumber < 1 ||
        dayRecord.dayNumber > 60
      ) {
        throw new DomainError(
          'Numbered itinerary days need a day number from 1 to 60.',
          'PRODUCT_ITINERARY_DAY_INVALID',
        );
      }
      dayNumber = dayRecord.dayNumber;
    } else if (dayRecord.dayNumber !== undefined && dayRecord.dayNumber !== null) {
      throw new DomainError(
        'Start Day and End Day cannot have a numbered day value.',
        'PRODUCT_ITINERARY_DAY_INVALID',
      );
    }
    return {
      kind: dayKind,
      dayNumber,
      title: normalizeRequiredText(
        dayRecord.title,
        160,
        'PRODUCT_ITINERARY_DAY_TITLE_INVALID',
        'Day title',
      ),
      overnightDestinationId: normalizeOptionalItemId(
        dayRecord.overnightDestinationId,
        'PRODUCT_ITINERARY_OVERNIGHT_INVALID',
        'Choose a valid overnight destination.',
      ),
      description: normalizeOptionalText(
        dayRecord.description,
        2000,
        'PRODUCT_ITINERARY_DESCRIPTION_INVALID',
        'Day description',
      ),
      tiers: normalizeTiers(dayRecord.tiers),
    };
  });

  const expectsStart = hasOvernightStart(type);
  const expectsEnd = hasEndDay(type);
  const startDays = days.filter((day) => day.kind === 'start');
  const endDays = days.filter((day) => day.kind === 'end');
  if (
    (expectsStart && (startDays.length !== 1 || days[0]?.kind !== 'start')) ||
    (!expectsStart && startDays.length > 0) ||
    (expectsEnd && (endDays.length !== 1 || days[days.length - 1]?.kind !== 'end')) ||
    (!expectsEnd && endDays.length > 0)
  ) {
    throw new DomainError(
      'Itinerary day structure does not match the selected start and end option.',
      'PRODUCT_ITINERARY_STRUCTURE_INVALID',
    );
  }

  const numberedDays = days.filter((day) => day.kind === 'day');
  if (numberedDays.length === 0) {
    throw new DomainError(
      'Add at least one numbered day to the itinerary.',
      'PRODUCT_ITINERARY_DAYS_REQUIRED',
    );
  }
  for (let index = 0; index < numberedDays.length; index += 1) {
    if (numberedDays[index]?.dayNumber !== index + 1) {
      throw new DomainError(
        'Numbered itinerary days must be ordered Day 1, Day 2, and so on.',
        'PRODUCT_ITINERARY_DAY_ORDER_INVALID',
      );
    }
  }

  return { startEndType: type, days };
}
