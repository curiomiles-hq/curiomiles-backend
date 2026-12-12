import { DomainError } from '../errors/domain.error.js';
import { EntityCode } from '../value-objects/entity-code.js';
import {
  normalizeAccessDescription,
  normalizeAccessName,
  parseAccessStatus,
  validateTimestamps,
  type AccessStatus,
} from './access-validation.js';

export interface DepartmentProps {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateDepartmentProps {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status?: AccessStatus;
  now?: Date;
}

export type DepartmentChanges = Partial<
  Pick<DepartmentProps, 'name' | 'code' | 'description' | 'status'>
>;

export class Department {
  private constructor(private readonly props: DepartmentProps) {}

  static create(input: CreateDepartmentProps): Department {
    const now = input.now ?? new Date();

    return Department.build({
      id: input.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: DepartmentProps): Department {
    return Department.build(props);
  }

  private static build(input: DepartmentProps): Department {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Department id is required.', 'DEPARTMENT_ID_REQUIRED');
    }

    validateTimestamps(input.createdAt, input.updatedAt);

    return new Department({
      id,
      name: normalizeAccessName(input.name, 'Department'),
      code: EntityCode.create(input.code).value,
      description: normalizeAccessDescription(input.description),
      status: parseAccessStatus(input.status),
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: DepartmentChanges, now = new Date()): Department {
    return Department.build({
      ...this.props,
      name: changes.name ?? this.props.name,
      code: changes.code ?? this.props.code,
      description: changes.description !== undefined ? changes.description : this.props.description,
      status: changes.status ?? this.props.status,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get code(): string {
    return this.props.code;
  }

  get description(): string | null {
    return this.props.description;
  }

  get status(): AccessStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}
