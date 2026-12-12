import { DomainError } from '../errors/domain.error.js';
import { EntityCode } from '../value-objects/entity-code.js';
import {
  normalizeAccessDescription,
  normalizeAccessName,
  normalizeReferenceIdList,
  parseAccessStatus,
  validateTimestamps,
  type AccessStatus,
} from './access-validation.js';

export interface InternalGroupProps {
  id: string;
  name: string;
  code: string;
  description: string | null;
  roleIds: string[];
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateInternalGroupProps {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  roleIds?: string[];
  status?: AccessStatus;
  now?: Date;
}

export type InternalGroupChanges = Partial<
  Pick<InternalGroupProps, 'name' | 'code' | 'description' | 'roleIds' | 'status'>
>;

export class InternalGroup {
  private constructor(private readonly props: InternalGroupProps) {}

  static create(input: CreateInternalGroupProps): InternalGroup {
    const now = input.now ?? new Date();

    return InternalGroup.build({
      id: input.id,
      name: input.name,
      code: input.code,
      description: input.description ?? null,
      roleIds: input.roleIds ?? [],
      status: input.status ?? 'active',
      createdAt: now,
      updatedAt: now,
    });
  }

  static rehydrate(props: InternalGroupProps): InternalGroup {
    return InternalGroup.build(props);
  }

  private static build(input: InternalGroupProps): InternalGroup {
    const id = input.id.trim();
    if (id.length === 0) {
      throw new DomainError('Group id is required.', 'GROUP_ID_REQUIRED');
    }

    validateTimestamps(input.createdAt, input.updatedAt);

    return new InternalGroup({
      id,
      name: normalizeAccessName(input.name, 'Group'),
      code: EntityCode.create(input.code).value,
      description: normalizeAccessDescription(input.description),
      roleIds: normalizeReferenceIdList(input.roleIds, 'role'),
      status: parseAccessStatus(input.status),
      createdAt: input.createdAt,
      updatedAt: input.updatedAt,
    });
  }

  update(changes: InternalGroupChanges, now = new Date()): InternalGroup {
    return InternalGroup.build({
      ...this.props,
      name: changes.name ?? this.props.name,
      code: changes.code ?? this.props.code,
      description: changes.description !== undefined ? changes.description : this.props.description,
      roleIds: changes.roleIds ?? this.props.roleIds,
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

  get roleIds(): string[] {
    return [...this.props.roleIds];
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
