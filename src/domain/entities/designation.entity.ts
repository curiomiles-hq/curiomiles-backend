import { DomainError } from '../errors/domain.error.js';
import { EntityCode } from '../value-objects/entity-code.js';
import {
  normalizeAccessDescription,
  normalizeAccessName,
  parseAccessStatus,
  validateTimestamps,
  type AccessStatus,
} from './access-validation.js';

export interface DesignationProps {
  id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateDesignationProps {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status?: AccessStatus;
  now?: Date;
}

export type DesignationChanges = Partial<
  Pick<DesignationProps, 'name' | 'code' | 'description' | 'status'>
>;

export class Designation {
  private constructor(private readonly props: DesignationProps) {}

  static create(input: CreateDesignationProps): Designation {
    const now = input.now ?? new Date();

    return Designation.build({
      id: input.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: DesignationProps): Designation {
    return Designation.build(props);
  }

  private static build(input: DesignationProps): Designation {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Designation id is required.', 'DESIGNATION_ID_REQUIRED');
    }

    validateTimestamps(input.createdAt, input.updatedAt);

    return new Designation({
      id,
      name: normalizeAccessName(input.name, 'Designation'),
      code: EntityCode.create(input.code).value,
      description: normalizeAccessDescription(input.description),
      status: parseAccessStatus(input.status),
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: DesignationChanges, now = new Date()): Designation {
    return Designation.build({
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
