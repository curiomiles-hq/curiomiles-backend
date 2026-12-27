import { DomainError } from '../errors/domain.error.js';

export interface DesignationProps {
  id: string;
  name: string;
}

export type DesignationInput = Omit<DesignationProps, 'id'>;

function normalizeName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 60) {
    throw new DomainError(
      'Designation name must be between 1 and 60 characters.',
      'DESIGNATION_NAME_INVALID',
    );
  }
  return trimmed;
}

export class Designation {
  private constructor(private readonly props: DesignationProps) {}

  static create(input: DesignationInput, id: string): Designation {
    const name = normalizeName(input.name);
    if (!id.trim()) {
      throw new DomainError('Designation id is required.', 'DESIGNATION_ID_INVALID');
    }
    return new Designation({ id, name });
  }

  static rename(existing: DesignationProps, name: unknown): Designation {
    return new Designation({ ...existing, name: normalizeName(name) });
  }

  static restore(props: DesignationProps): Designation {
    return new Designation({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  toProps(): DesignationProps {
    return { ...this.props };
  }
}
