import { DomainError } from '../errors/domain.error.js';

export const SERVICE_INVENTORY_TYPES = ['stay', 'transport', 'vehicle', 'activity'] as const;
export type ServiceInventoryType = (typeof SERVICE_INVENTORY_TYPES)[number];

export const SERVICE_INVENTORY_STATUSES = ['active', 'inactive'] as const;
export type ServiceInventoryStatus = (typeof SERVICE_INVENTORY_STATUSES)[number];

export const SERVICE_RATE_UNITS = [
  'per_night',
  'per_transfer',
  'per_day',
  'per_person',
  'per_group',
] as const;
export type ServiceRateUnit = (typeof SERVICE_RATE_UNITS)[number];

export const STAY_PROPERTY_TYPES = [
  'hotel',
  'resort',
  'villa',
  'homestay',
  'apartment',
  'guesthouse',
  'other',
] as const;
export type StayPropertyType = (typeof STAY_PROPERTY_TYPES)[number];

export const STAY_MEALS = ['breakfast', 'lunch', 'dinner'] as const;
export type StayMeal = (typeof STAY_MEALS)[number];

export const TRANSPORT_MODES = [
  'airport_transfer',
  'rail',
  'bus',
  'ferry',
  'private_transfer',
  'other',
] as const;
export type TransportMode = (typeof TRANSPORT_MODES)[number];

export const VEHICLE_TYPES = ['car', 'suv', 'van', 'coach', 'bus', 'other'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const ACTIVITY_CATEGORIES = [
  'sightseeing',
  'adventure',
  'culture',
  'food',
  'wellness',
  'water',
  'wildlife',
  'other',
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const ACTIVITY_DIFFICULTIES = ['easy', 'moderate', 'challenging'] as const;
export type ActivityDifficulty = (typeof ACTIVITY_DIFFICULTIES)[number];

export interface ServiceDestination {
  cityId: string;
  name: string;
  countryId: string;
  countryName: string;
  regionId: string;
  regionName: string;
}

export interface StayDetails {
  propertyType: StayPropertyType;
  starRating: number | null;
  checkInTime: string;
  checkOutTime: string;
  amenities: string[];
  meals: StayMeal[];
  images: string[];
}

export interface TransportDetails {
  mode: TransportMode;
  origin: string;
  destinationPoint: string;
  durationHours: number | null;
  capacity: number | null;
}

export interface VehicleDetails {
  vehicleType: VehicleType;
  model: string;
  registrationNumber: string;
  seatCapacity: number | null;
  driverIncluded: boolean;
  airConditioned: boolean;
}

export interface ActivityDetails {
  category: ActivityCategory;
  durationHours: number | null;
  difficulty: ActivityDifficulty;
  minParticipants: number;
  maxParticipants: number | null;
  inclusions: string[];
}

export interface ServiceInventoryProps {
  id: string;
  type: ServiceInventoryType;
  name: string;
  supplierName: string;
  destination: ServiceDestination | null;
  description: string;
  basePrice: number | null;
  currency: string;
  rateUnit: ServiceRateUnit;
  status: ServiceInventoryStatus;
  stayDetails: StayDetails | null;
  transportDetails: TransportDetails | null;
  vehicleDetails: VehicleDetails | null;
  activityDetails: ActivityDetails | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateServiceInventoryInput {
  id: string;
  type: ServiceInventoryType;
  name: string;
  supplierName: string;
  destination?: ServiceDestination | null;
  description?: string;
  basePrice?: number | null;
  currency?: string;
  rateUnit?: ServiceRateUnit;
  status?: ServiceInventoryStatus;
  stayDetails?: StayDetails;
  transportDetails?: TransportDetails;
  vehicleDetails?: VehicleDetails;
  activityDetails?: ActivityDetails;
  now?: Date;
}

export type UpdateServiceInventoryInput = Partial<
  Omit<
    ServiceInventoryProps,
    | 'id'
    | 'type'
    | 'createdAt'
    | 'updatedAt'
    | 'stayDetails'
    | 'transportDetails'
    | 'vehicleDetails'
    | 'activityDetails'
  >
> & {
  stayDetails?: StayDetails;
  transportDetails?: TransportDetails;
  vehicleDetails?: VehicleDetails;
  activityDetails?: ActivityDetails;
  now?: Date;
};

const NAME_MAX = 150;
const SUPPLIER_MAX = 150;
const DESCRIPTION_MAX = 5_000;
const POINT_MAX = 200;
const MODEL_MAX = 150;
const REGISTRATION_MAX = 40;
const AMENITY_MAX = 100;
const MAX_AMENITIES = 30;
const MAX_INCLUSIONS = 30;
const IMAGE_URL_MAX = 2_000;
const MAX_STAY_IMAGES = 20;

const DEFAULT_RATE_UNITS: Record<ServiceInventoryType, ServiceRateUnit> = {
  stay: 'per_night',
  transport: 'per_transfer',
  vehicle: 'per_day',
  activity: 'per_person',
};

function text(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function requiredText(
  value: string | null | undefined,
  label: string,
  min: number,
  max: number,
  code: string,
): string {
  const normalized = text(value);
  if (normalized.length < min || normalized.length > max) {
    throw new DomainError(`${label} must be between ${min} and ${max} characters.`, code);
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

function optionalNumber(
  value: number | null | undefined,
  label: string,
  min: number,
  max: number,
  code: string,
  integer = false,
): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (integer && !Number.isInteger(value))
  ) {
    throw new DomainError(`${label} must be between ${min} and ${max}.`, code);
  }
  return value;
}

function normalizeTextList(
  values: string[] | undefined,
  label: string,
  maxItems: number,
  maxLength: number,
): string[] {
  if (!values?.length) {
    return [];
  }
  if (values.length > maxItems) {
    throw new DomainError(`${label} can have at most ${maxItems} items.`, 'INVALID_SERVICE_LIST');
  }
  return values.map((value) => requiredText(value, label, 1, maxLength, 'INVALID_SERVICE_LIST'));
}

function normalizeTime(value: string | undefined, label: string): string {
  const normalized = text(value);
  if (!normalized) {
    return '';
  }
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(normalized)) {
    throw new DomainError(`${label} must use HH:MM format.`, 'INVALID_SERVICE_TIME');
  }
  return normalized;
}

function normalizeDestination(
  input: ServiceDestination | null | undefined,
): ServiceDestination | null {
  if (!input) {
    return null;
  }
  const cityId = text(input.cityId);
  if (!cityId) {
    throw new DomainError('Destination city id is required.', 'INVALID_SERVICE_DESTINATION');
  }
  return {
    cityId,
    name: optionalText(input.name, 'Destination name', 200, 'INVALID_SERVICE_DESTINATION'),
    countryId: text(input.countryId),
    countryName: optionalText(
      input.countryName,
      'Destination country',
      200,
      'INVALID_SERVICE_DESTINATION',
    ),
    regionId: text(input.regionId),
    regionName: optionalText(
      input.regionName,
      'Destination region',
      200,
      'INVALID_SERVICE_DESTINATION',
    ),
  };
}

function normalizeStayMeals(meals: StayMeal[] | undefined): StayMeal[] {
  return [
    ...new Set(
      (meals ?? []).map((meal) => enumValue(meal, STAY_MEALS, 'Meal', 'INVALID_STAY_MEAL')),
    ),
  ];
}

function normalizeStayImages(images: string[] | undefined): string[] {
  if (!images?.length) {
    return [];
  }
  if (images.length > MAX_STAY_IMAGES) {
    throw new DomainError(
      `A stay can have at most ${MAX_STAY_IMAGES} pictures.`,
      'INVALID_STAY_IMAGES',
    );
  }
  return images.map((image) => {
    const normalized = text(image);
    if (!normalized || normalized.length > IMAGE_URL_MAX || !/^https?:\/\//i.test(normalized)) {
      throw new DomainError(
        `Each stay picture must be an http(s) URL of at most ${IMAGE_URL_MAX} characters.`,
        'INVALID_STAY_IMAGES',
      );
    }
    return normalized;
  });
}

function normalizeStayDetails(input: StayDetails): StayDetails {
  return {
    propertyType: enumValue(
      input.propertyType,
      STAY_PROPERTY_TYPES,
      'Property type',
      'INVALID_STAY_PROPERTY_TYPE',
    ),
    starRating:
      input.starRating === null || input.starRating === undefined
        ? null
        : optionalNumber(input.starRating, 'Star rating', 1, 5, 'INVALID_STAY_STAR_RATING', true),
    checkInTime: normalizeTime(input.checkInTime, 'Check-in time'),
    checkOutTime: normalizeTime(input.checkOutTime, 'Check-out time'),
    amenities: normalizeTextList(input.amenities, 'Amenity', MAX_AMENITIES, AMENITY_MAX),
    meals: normalizeStayMeals(input.meals),
    images: normalizeStayImages(input.images),
  };
}

function normalizeTransportDetails(input: TransportDetails): TransportDetails {
  return {
    mode: enumValue(input.mode, TRANSPORT_MODES, 'Transport mode', 'INVALID_TRANSPORT_MODE'),
    origin: optionalText(input.origin, 'Origin', POINT_MAX, 'INVALID_TRANSPORT_POINT'),
    destinationPoint: optionalText(
      input.destinationPoint,
      'Destination point',
      POINT_MAX,
      'INVALID_TRANSPORT_POINT',
    ),
    durationHours: optionalNumber(
      input.durationHours,
      'Duration hours',
      0.1,
      500,
      'INVALID_TRANSPORT_DURATION',
    ),
    capacity: optionalNumber(
      input.capacity,
      'Capacity',
      1,
      10_000,
      'INVALID_TRANSPORT_CAPACITY',
      true,
    ),
  };
}

function normalizeVehicleDetails(input: VehicleDetails): VehicleDetails {
  return {
    vehicleType: enumValue(
      input.vehicleType,
      VEHICLE_TYPES,
      'Vehicle type',
      'INVALID_VEHICLE_TYPE',
    ),
    model: optionalText(input.model, 'Vehicle model', MODEL_MAX, 'INVALID_VEHICLE_MODEL'),
    registrationNumber: optionalText(
      input.registrationNumber,
      'Registration number',
      REGISTRATION_MAX,
      'INVALID_VEHICLE_REGISTRATION',
    ),
    seatCapacity: optionalNumber(
      input.seatCapacity,
      'Seat capacity',
      1,
      500,
      'INVALID_VEHICLE_CAPACITY',
      true,
    ),
    driverIncluded: Boolean(input.driverIncluded),
    airConditioned: Boolean(input.airConditioned),
  };
}

function normalizeActivityDetails(input: ActivityDetails): ActivityDetails {
  const minParticipants = optionalNumber(
    input.minParticipants,
    'Minimum participants',
    1,
    10_000,
    'INVALID_ACTIVITY_PARTICIPANTS',
    true,
  );
  const maxParticipants = optionalNumber(
    input.maxParticipants,
    'Maximum participants',
    1,
    10_000,
    'INVALID_ACTIVITY_PARTICIPANTS',
    true,
  );
  if (minParticipants !== null && maxParticipants !== null && maxParticipants < minParticipants) {
    throw new DomainError(
      'Maximum participants cannot be less than minimum participants.',
      'INVALID_ACTIVITY_PARTICIPANTS',
    );
  }

  return {
    category: enumValue(
      input.category,
      ACTIVITY_CATEGORIES,
      'Activity category',
      'INVALID_ACTIVITY_CATEGORY',
    ),
    durationHours: optionalNumber(
      input.durationHours,
      'Duration hours',
      0.1,
      500,
      'INVALID_ACTIVITY_DURATION',
    ),
    difficulty: enumValue(
      input.difficulty,
      ACTIVITY_DIFFICULTIES,
      'Activity difficulty',
      'INVALID_ACTIVITY_DIFFICULTY',
    ),
    minParticipants: minParticipants ?? 1,
    maxParticipants,
    inclusions: normalizeTextList(input.inclusions, 'Inclusion', MAX_INCLUSIONS, 200),
  };
}

function serviceDetailsForType(
  type: ServiceInventoryType,
  input: Pick<
    CreateServiceInventoryInput,
    'stayDetails' | 'transportDetails' | 'vehicleDetails' | 'activityDetails'
  >,
): Pick<
  ServiceInventoryProps,
  'stayDetails' | 'transportDetails' | 'vehicleDetails' | 'activityDetails'
> {
  const empty = {
    stayDetails: null,
    transportDetails: null,
    vehicleDetails: null,
    activityDetails: null,
  };

  if (type === 'stay') {
    if (!input.stayDetails) {
      throw new DomainError('Stay details are required for a stay.', 'SERVICE_DETAILS_REQUIRED');
    }
    return { ...empty, stayDetails: normalizeStayDetails(input.stayDetails) };
  }
  if (type === 'transport') {
    if (!input.transportDetails) {
      throw new DomainError(
        'Transport details are required for a transport service.',
        'SERVICE_DETAILS_REQUIRED',
      );
    }
    return { ...empty, transportDetails: normalizeTransportDetails(input.transportDetails) };
  }
  if (type === 'vehicle') {
    if (!input.vehicleDetails) {
      throw new DomainError(
        'Vehicle details are required for a vehicle.',
        'SERVICE_DETAILS_REQUIRED',
      );
    }
    return { ...empty, vehicleDetails: normalizeVehicleDetails(input.vehicleDetails) };
  }
  if (!input.activityDetails) {
    throw new DomainError(
      'Activity details are required for an activity.',
      'SERVICE_DETAILS_REQUIRED',
    );
  }
  return { ...empty, activityDetails: normalizeActivityDetails(input.activityDetails) };
}

export class ServiceInventory {
  private constructor(private readonly props: ServiceInventoryProps) {}

  static create(input: CreateServiceInventoryInput): ServiceInventory {
    const now = input.now ?? new Date();
    const type = enumValue(
      input.type,
      SERVICE_INVENTORY_TYPES,
      'Service type',
      'INVALID_SERVICE_TYPE',
    );
    const isStay = type === 'stay';
    const currency = isStay ? 'INR' : text(input.currency).toUpperCase() || 'INR';
    if (!isStay && !/^[A-Z]{3}$/.test(currency)) {
      throw new DomainError('Currency must be a three-letter code.', 'INVALID_SERVICE_CURRENCY');
    }

    return new ServiceInventory({
      id: input.id,
      type,
      name: requiredText(input.name, 'Service name', 2, NAME_MAX, 'INVALID_SERVICE_NAME'),
      supplierName: requiredText(
        input.supplierName,
        'Supplier name',
        2,
        SUPPLIER_MAX,
        'INVALID_SERVICE_SUPPLIER',
      ),
      destination: normalizeDestination(input.destination),
      description: optionalText(
        input.description,
        'Description',
        DESCRIPTION_MAX,
        'INVALID_SERVICE_DESCRIPTION',
      ),
      basePrice: isStay
        ? null
        : optionalNumber(input.basePrice, 'Base price', 0, 1_000_000_000, 'INVALID_SERVICE_PRICE'),
      currency,
      rateUnit: isStay
        ? 'per_night'
        : input.rateUnit !== undefined
          ? enumValue(input.rateUnit, SERVICE_RATE_UNITS, 'Rate unit', 'INVALID_SERVICE_RATE_UNIT')
          : DEFAULT_RATE_UNITS[type],
      status:
        input.status !== undefined
          ? enumValue(input.status, SERVICE_INVENTORY_STATUSES, 'Status', 'INVALID_SERVICE_STATUS')
          : 'active',
      ...serviceDetailsForType(type, input),
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: ServiceInventoryProps): ServiceInventory {
    return new ServiceInventory(props);
  }

  updateDetails(input: UpdateServiceInventoryInput): ServiceInventory {
    const now = input.now ?? new Date();
    const isStay = this.props.type === 'stay';
    const currency = isStay
      ? 'INR'
      : input.currency !== undefined
        ? text(input.currency).toUpperCase()
        : this.props.currency;
    if (!isStay && !/^[A-Z]{3}$/.test(currency)) {
      throw new DomainError('Currency must be a three-letter code.', 'INVALID_SERVICE_CURRENCY');
    }

    const nextDetails =
      input.stayDetails !== undefined ||
      input.transportDetails !== undefined ||
      input.vehicleDetails !== undefined ||
      input.activityDetails !== undefined
        ? serviceDetailsForType(this.props.type, input)
        : {
            stayDetails: this.props.stayDetails,
            transportDetails: this.props.transportDetails,
            vehicleDetails: this.props.vehicleDetails,
            activityDetails: this.props.activityDetails,
          };

    return new ServiceInventory({
      ...this.props,
      name:
        input.name !== undefined
          ? requiredText(input.name, 'Service name', 2, NAME_MAX, 'INVALID_SERVICE_NAME')
          : this.props.name,
      supplierName:
        input.supplierName !== undefined
          ? requiredText(
              input.supplierName,
              'Supplier name',
              2,
              SUPPLIER_MAX,
              'INVALID_SERVICE_SUPPLIER',
            )
          : this.props.supplierName,
      destination:
        input.destination !== undefined
          ? normalizeDestination(input.destination)
          : this.props.destination,
      description:
        input.description !== undefined
          ? optionalText(
              input.description,
              'Description',
              DESCRIPTION_MAX,
              'INVALID_SERVICE_DESCRIPTION',
            )
          : this.props.description,
      basePrice: isStay
        ? null
        : input.basePrice !== undefined
          ? optionalNumber(input.basePrice, 'Base price', 0, 1_000_000_000, 'INVALID_SERVICE_PRICE')
          : this.props.basePrice,
      currency,
      rateUnit: isStay
        ? 'per_night'
        : input.rateUnit !== undefined
          ? enumValue(input.rateUnit, SERVICE_RATE_UNITS, 'Rate unit', 'INVALID_SERVICE_RATE_UNIT')
          : this.props.rateUnit,
      status:
        input.status !== undefined
          ? enumValue(input.status, SERVICE_INVENTORY_STATUSES, 'Status', 'INVALID_SERVICE_STATUS')
          : this.props.status,
      ...nextDetails,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }
  get type(): ServiceInventoryType {
    return this.props.type;
  }
  get name(): string {
    return this.props.name;
  }
  get supplierName(): string {
    return this.props.supplierName;
  }
  get destination(): ServiceDestination | null {
    return this.props.destination ? { ...this.props.destination } : null;
  }
  get description(): string {
    return this.props.description;
  }
  get basePrice(): number | null {
    return this.props.basePrice;
  }
  get currency(): string {
    return this.props.currency;
  }
  get rateUnit(): ServiceRateUnit {
    return this.props.rateUnit;
  }
  get status(): ServiceInventoryStatus {
    return this.props.status;
  }
  get stayDetails(): StayDetails | null {
    return this.props.stayDetails
      ? {
          ...this.props.stayDetails,
          amenities: [...this.props.stayDetails.amenities],
          meals: [...this.props.stayDetails.meals],
          images: [...this.props.stayDetails.images],
        }
      : null;
  }
  get transportDetails(): TransportDetails | null {
    return this.props.transportDetails ? { ...this.props.transportDetails } : null;
  }
  get vehicleDetails(): VehicleDetails | null {
    return this.props.vehicleDetails ? { ...this.props.vehicleDetails } : null;
  }
  get activityDetails(): ActivityDetails | null {
    return this.props.activityDetails
      ? {
          ...this.props.activityDetails,
          inclusions: [...this.props.activityDetails.inclusions],
        }
      : null;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
  toProps(): ServiceInventoryProps {
    return {
      ...this.props,
      destination: this.destination,
      stayDetails: this.stayDetails,
      transportDetails: this.transportDetails,
      vehicleDetails: this.vehicleDetails,
      activityDetails: this.activityDetails,
    };
  }
}
