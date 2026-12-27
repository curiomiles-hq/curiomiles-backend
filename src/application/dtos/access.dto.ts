import type {
  PermissionKey,
  PermissionTargetType,
} from '../../domain/entities/permission-rule.entity.js';

export interface PermissionCatalogItemDTO {
  key: PermissionKey;
  label: string;
  group: 'tab' | 'action';
  description: string;
}

export interface NamedRefDTO {
  id: string;
  name: string;
}

export interface PermissionTargetSettingsDTO {
  id: string;
  name: string;
  permissions: PermissionKey[];
}

export interface PermissionSettingsDTO {
  catalog: PermissionCatalogItemDTO[];
  departments: PermissionTargetSettingsDTO[];
  designations: PermissionTargetSettingsDTO[];
}

export interface PermissionRuleDTO {
  targetType: PermissionTargetType;
  targetId: string;
  permissions: PermissionKey[];
}

export interface UserPermissionsDTO {
  userId: string;
  permissions: PermissionKey[];
}
