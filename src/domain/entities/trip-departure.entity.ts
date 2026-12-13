import { DomainError } from '../errors/domain.error.js';

export const TRIP_COSTING_CATEGORIES = ['accommodation', 'transport'] as const;
export type TripCostingCategory = (typeof TRIP_COSTING_CATEGORIES)[number];

export const ACCOMMODATION_SHARINGS = ['single', 'double', 'triple', 'other'] as const;
export type AccommodationSharing = (typeof ACCOMMODATION_SHARINGS)[number];

export interface TripAccommodationCostingLine {
  id: string;
  category: 'accommodation';
  label: string;
  sharing: AccommodationSharing;
  costToUs: number;
  baseCost: number;
  slashedCost: number;
  cost: number;
}

export interface TripTransportCostingLine {
  id: string;
  category: 'transport';
  label: string;
  vehicleId: string;
  vehicleName: string;
  costToUs: number;
  baseCost: number;
  slashedCost: number;
  cost: number;
}

export type TripCostingLine = TripAccommodationCostingLine | TripTransportCostingLine;

export type TripCostingLineInput =
  | {
      id?: string;
      category: 'accommodation';
      sharing: AccommodationSharing;
      label?: string;
      costToUs: number;
      baseCost: number;
      slashedCost: number;
      cost: number;
    }
  | {
      id?: string;
      category: 'transport';
      vehicleId: string;
      vehicleName?: string;
      label?: string;
      costToUs: number;
      baseCost: number;
      slashedCost: number;
      cost: number;
    };

export interface TripCostingProps {
  tripId: string;
  lines: TripCostingLine[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTripCostingInput {
  tripId: string;
  lines?: TripCostingLineInput[];
  now?: Date;
}

export interface TripBatchProps {
  id: string;
  tripId: string;
  startDate: string;
  endDate: string;
  lines: TripCostingLine[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateTripBatchInput {
  id: string;
  tripId: string;
  startDate: string;
  endDate: string;
  lines?: TripCostingLineInput[];
  now?: Date;
}

export interface UpdateTripBatchInput {
  startDate?: string;
  endDate?: string;
  lines?: TripCostingLineInput[];
  now?: Date;
}

const MAX_COSTING_LINES = 50;
const COSTING_LABEL_MAX = 150;
const COSTING_VEHICLE_NAME_MAX = 150;
const COSTING_AMOUNT_MAX = 1_000_000_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const DEFAULT_SHARING_LABELS: Record<AccommodationSharing, string> = {
  single: 'Single sharing',
  double: 'Double sharing',
  triple: 'Triple sharing',
  other: '',
};

function text(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function requiredText(
  value: string | null | undefined,
  label: string,
  max: number,
  code: string,
): string {
  const normalized = text(value);
  if (!normalized || normalized.length > max) {
    throw new DomainError(`${label} is required and must be at most ${max} characters.`, code);
  }
  return normalized;
}

function optionalText(
  value: string | null | undefined,
  label: string,
  max: number,
  code: string,
): string {
  const normalized = text(value);
  if (normalized.length > max) {
    throw new DomainError(`${label} must be at most ${max} characters.`, code);
  }
  return normalized;
}

function enumValue<T extends string>(
  value: string,
  values: readonly T[],
  label: string,
  code: string,
): T {
  if (!values.includes(value as T)) {
    throw new DomainError(`${label} is invalid.`, code);
  }
  return value as T;
}

function normalizeAmount(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 0 || value > COSTING_AMOUNT_MAX) {
    throw new DomainError(
      `${label} must be between 0 and ${COSTING_AMOUNT_MAX}.`,
      'INVALID_TRIP_COSTING_AMOUNT',
    );
  }
  return value;
}

function normalizeDate(value: string, label: string): string {
  const normalized = text(value);
  if (!DATE_PATTERN.test(normalized)) {
    throw new DomainError(`${label} must use YYYY-MM-DD format.`, 'INVALID_TRIP_BATCH_DATE');
  }
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== normalized) {
    throw new DomainError(`${label} is not a valid calendar date.`, 'INVALID_TRIP_BATCH_DATE');
  }
  return normalized;
}

function assertDateRange(startDate: string, endDate: string): void {
  if (endDate < startDate) {
    throw new DomainError(
      'Batch end date cannot be before the start date.',
      'INVALID_TRIP_BATCH_DATES',
    );
  }
}

function normalizeCostingLines(lines: TripCostingLineInput[]): TripCostingLine[] {
  if (lines.length > MAX_COSTING_LINES) {
    throw new DomainError(
      `A costing can have at most ${MAX_COSTING_LINES} lines.`,
      'TOO_MANY_TRIP_COSTING_LINES',
    );
  }

  if (new Set(lines.map((line) => line.category)).size > 1) {
    throw new DomainError(
      'A costing must use either accommodation or transport lines, not both.',
      'MIXED_TRIP_COSTING_CATEGORIES',
    );
  }

  const seen = new Set<string>();
  return lines.map((line) => {
    const id = text(line.id);
    if (!id || seen.has(id)) {
      throw new DomainError('Costing line ids must be present and unique.', 'INVALID_TRIP_COSTING');
    }
    seen.add(id);

    const amounts = {
      costToUs: normalizeAmount(line.costToUs, 'Cost to us'),
      baseCost: normalizeAmount(line.baseCost, 'Base cost'),
      slashedCost: normalizeAmount(line.slashedCost, 'Slashed cost'),
      cost: normalizeAmount(line.cost, 'Cost'),
    };

    if (line.category === 'accommodation') {
      const sharing = enumValue(
        line.sharing,
        ACCOMMODATION_SHARINGS,
        'Accommodation sharing',
        'INVALID_TRIP_COSTING',
      );
      const label =
        optionalText(line.label, 'Costing label', COSTING_LABEL_MAX, 'INVALID_TRIP_COSTING') ||
        DEFAULT_SHARING_LABELS[sharing];
      if (!label) {
        throw new DomainError(
          'A custom accommodation option needs a label.',
          'INVALID_TRIP_COSTING',
        );
      }
      return {
        id,
        category: 'accommodation',
        sharing,
        label,
        ...amounts,
      };
    }

    if (line.category === 'transport') {
      const vehicleId = requiredText(line.vehicleId, 'Vehicle id', 100, 'INVALID_TRIP_COSTING');
      const vehicleName = requiredText(
        line.vehicleName,
        'Vehicle name',
        COSTING_VEHICLE_NAME_MAX,
        'INVALID_TRIP_COSTING',
      );
      return {
        id,
        category: 'transport',
        vehicleId,
        vehicleName,
        label:
          optionalText(line.label, 'Costing label', COSTING_LABEL_MAX, 'INVALID_TRIP_COSTING') ||
          vehicleName,
        ...amounts,
      };
    }

    throw new DomainError('Costing category is invalid.', 'INVALID_TRIP_COSTING');
  });
}

export class TripCosting {
  private constructor(private readonly props: TripCostingProps) {}

  static create(input: CreateTripCostingInput): TripCosting {
    const now = input.now ?? new Date();
    return new TripCosting({
      tripId: requiredText(input.tripId, 'Trip id', 100, 'INVALID_TRIP_COSTING'),
      lines: normalizeCostingLines(input.lines ?? []),
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: TripCostingProps): TripCosting {
    return new TripCosting(props);
  }

  updateLines(lines: TripCostingLineInput[], now = new Date()): TripCosting {
    return new TripCosting({
      ...this.props,
      lines: normalizeCostingLines(lines),
      updatedAt: now,
    });
  }

  get tripId(): string {
    return this.props.tripId;
  }
  get lines(): TripCostingLine[] {
    return this.props.lines.map((line) => ({ ...line }));
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  toProps(): TripCostingProps {
    return { ...this.props, lines: this.lines };
  }
}

export class TripBatch {
  private constructor(private readonly props: TripBatchProps) {}

  static create(input: CreateTripBatchInput): TripBatch {
    const now = input.now ?? new Date();
    const startDate = normalizeDate(input.startDate, 'Start date');
    const endDate = normalizeDate(input.endDate, 'End date');
    assertDateRange(startDate, endDate);

    return new TripBatch({
      id: requiredText(input.id, 'Batch id', 100, 'INVALID_TRIP_BATCH'),
      tripId: requiredText(input.tripId, 'Trip id', 100, 'INVALID_TRIP_BATCH'),
      startDate,
      endDate,
      lines: normalizeCostingLines(input.lines ?? []),
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: TripBatchProps): TripBatch {
    return new TripBatch(props);
  }

  updateDetails(input: UpdateTripBatchInput): TripBatch {
    const startDate =
      input.startDate !== undefined
        ? normalizeDate(input.startDate, 'Start date')
        : this.props.startDate;
    const endDate =
      input.endDate !== undefined ? normalizeDate(input.endDate, 'End date') : this.props.endDate;
    assertDateRange(startDate, endDate);

    return new TripBatch({
      ...this.props,
      startDate,
      endDate,
      lines: input.lines !== undefined ? normalizeCostingLines(input.lines) : this.props.lines,
      updatedAt: input.now ?? new Date(),
    });
  }

  get id(): string {
    return this.props.id;
  }
  get tripId(): string {
    return this.props.tripId;
  }
  get startDate(): string {
    return this.props.startDate;
  }
  get endDate(): string {
    return this.props.endDate;
  }
  get lines(): TripCostingLine[] {
    return this.props.lines.map((line) => ({ ...line }));
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  toProps(): TripBatchProps {
    return { ...this.props, lines: this.lines };
  }
}
