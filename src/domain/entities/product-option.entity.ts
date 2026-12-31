import { DomainError } from '../errors/domain.error.js';

export interface ProductOptionProps {
  id: string;
  name: string;
  nameKey: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductOptionInput {
  name: string;
  sortOrder?: number;
}

function normalizeOptionName(value: unknown, code: string, label: string): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 60) {
    throw new DomainError(`${label} must be between 1 and 60 characters.`, code);
  }
  return name;
}

function normalizeSortOrder(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new DomainError(
      'Option sort order must be a non-negative whole number.',
      'PRODUCT_OPTION_SORT_INVALID',
    );
  }
  return value;
}

export class ProductAudience {
  private constructor(private readonly props: ProductOptionProps) {}

  static create(input: ProductOptionInput): ProductAudience {
    const name = normalizeOptionName(input.name, 'PRODUCT_AUDIENCE_NAME_INVALID', 'Audience name');
    const now = new Date().toISOString();
    return new ProductAudience({
      id: '',
      name,
      nameKey: name.toLowerCase(),
      sortOrder: normalizeSortOrder(input.sortOrder),
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: ProductOptionProps): ProductAudience {
    return new ProductAudience({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): ProductOptionProps {
    return { ...this.props };
  }
}

export class ProductTheme {
  private constructor(private readonly props: ProductOptionProps) {}

  static create(input: ProductOptionInput): ProductTheme {
    const name = normalizeOptionName(input.name, 'PRODUCT_THEME_NAME_INVALID', 'Theme name');
    const now = new Date().toISOString();
    return new ProductTheme({
      id: '',
      name,
      nameKey: name.toLowerCase(),
      sortOrder: normalizeSortOrder(input.sortOrder),
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: ProductOptionProps): ProductTheme {
    return new ProductTheme({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): ProductOptionProps {
    return { ...this.props };
  }
}
