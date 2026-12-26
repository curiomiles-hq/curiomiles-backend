import { DomainError } from '../errors/domain.error.js';

export const SUPPLY_OPTION_CATEGORIES = [
  'stay_type',
  'hotel_category',
  'room_option',
  'amenity',
  'transport_kind',
  'transport_driven_by',
  'activity_category',
] as const;
export type SupplyOptionCategory = (typeof SUPPLY_OPTION_CATEGORIES)[number];

export interface SupplyOptionProps {
  id: string;
  category: SupplyOptionCategory;
  name: string;
}

export type SupplyOptionInput = Omit<SupplyOptionProps, 'id'>;

function normalizeName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 60) {
    throw new DomainError(
      'Option name must be between 1 and 60 characters.',
      'SUPPLY_OPTION_NAME_INVALID',
    );
  }
  return trimmed;
}

export class SupplyOption {
  private constructor(private readonly props: SupplyOptionProps) {}

  static create(input: SupplyOptionInput, id: string): SupplyOption {
    const name = normalizeName(input.name);
    if (!SUPPLY_OPTION_CATEGORIES.includes(input.category)) {
      throw new DomainError('Choose a valid option category.', 'SUPPLY_OPTION_CATEGORY_INVALID');
    }
    if (!id.trim()) {
      throw new DomainError('Option id is required.', 'SUPPLY_OPTION_ID_INVALID');
    }
    return new SupplyOption({ id, category: input.category, name });
  }

  static rename(existing: SupplyOptionProps, name: unknown): SupplyOption {
    return new SupplyOption({ ...existing, name: normalizeName(name) });
  }

  static restore(props: SupplyOptionProps): SupplyOption {
    return new SupplyOption({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get category(): SupplyOptionCategory {
    return this.props.category;
  }

  get name(): string {
    return this.props.name;
  }

  toProps(): SupplyOptionProps {
    return { ...this.props };
  }
}
