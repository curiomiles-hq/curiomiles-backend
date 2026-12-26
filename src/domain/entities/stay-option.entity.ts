import { DomainError } from '../errors/domain.error.js';

export const STAY_OPTION_CATEGORIES = [
  'stay_type',
  'hotel_category',
  'room_option',
  'amenity',
] as const;
export type StayOptionCategory = (typeof STAY_OPTION_CATEGORIES)[number];

export interface StayOptionProps {
  id: string;
  category: StayOptionCategory;
  name: string;
}

export type StayOptionInput = Omit<StayOptionProps, 'id'>;

export class StayOption {
  private constructor(private readonly props: StayOptionProps) {}

  static create(input: StayOptionInput, id: string): StayOption {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (name.length < 1 || name.length > 60) {
      throw new DomainError(
        'Option name must be between 1 and 60 characters.',
        'STAY_OPTION_NAME_INVALID',
      );
    }
    if (!STAY_OPTION_CATEGORIES.includes(input.category)) {
      throw new DomainError('Choose a valid option category.', 'STAY_OPTION_CATEGORY_INVALID');
    }
    if (!id.trim()) {
      throw new DomainError('Option id is required.', 'STAY_OPTION_ID_INVALID');
    }
    return new StayOption({ id, category: input.category, name });
  }

  static restore(props: StayOptionProps): StayOption {
    return new StayOption({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get category(): StayOptionCategory {
    return this.props.category;
  }

  get name(): string {
    return this.props.name;
  }

  toProps(): StayOptionProps {
    return { ...this.props };
  }
}
