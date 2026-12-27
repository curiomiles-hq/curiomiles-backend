import { DomainError } from '../errors/domain.error.js';

export interface DepartmentProps {
  id: string;
  name: string;
}

export type DepartmentInput = Omit<DepartmentProps, 'id'>;

function normalizeName(name: unknown): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed.length < 1 || trimmed.length > 60) {
    throw new DomainError(
      'Department name must be between 1 and 60 characters.',
      'DEPARTMENT_NAME_INVALID',
    );
  }
  return trimmed;
}

export class Department {
  private constructor(private readonly props: DepartmentProps) {}

  static create(input: DepartmentInput, id: string): Department {
    const name = normalizeName(input.name);
    if (!id.trim()) {
      throw new DomainError('Department id is required.', 'DEPARTMENT_ID_INVALID');
    }
    return new Department({ id, name });
  }

  static rename(existing: DepartmentProps, name: unknown): Department {
    return new Department({ ...existing, name: normalizeName(name) });
  }

  static restore(props: DepartmentProps): Department {
    return new Department({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  toProps(): DepartmentProps {
    return { ...this.props };
  }
}
