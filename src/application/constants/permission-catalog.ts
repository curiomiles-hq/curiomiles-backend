import type { PermissionKey } from '../../domain/entities/permission-rule.entity.js';

export interface PermissionCatalogItem {
  key: PermissionKey;
  label: string;
  group: 'tab' | 'action';
  description: string;
}

export const PERMISSION_CATALOG: PermissionCatalogItem[] = [
  {
    key: 'supply.stays',
    label: 'Stays',
    group: 'tab',
    description: 'See the Stays tab under Supply.',
  },
  {
    key: 'supply.transport',
    label: 'Transport',
    group: 'tab',
    description: 'See the Transport tab under Supply.',
  },
  {
    key: 'supply.activities',
    label: 'Activities',
    group: 'tab',
    description: 'See the Activities tab under Supply.',
  },
  {
    key: 'supply.options',
    label: 'Supply Options',
    group: 'tab',
    description: 'See the Supply Options tab under Supply.',
  },
  {
    key: 'users.view',
    label: 'Users',
    group: 'tab',
    description: 'See the Users tab.',
  },
  {
    key: 'users.manage',
    label: 'Add / edit users',
    group: 'action',
    description: 'Onboard and edit users (also shows the Users tab).',
  },
  {
    key: 'access.departments',
    label: 'Departments',
    group: 'tab',
    description: 'See and manage Departments under Access Control.',
  },
  {
    key: 'access.designations',
    label: 'Designations',
    group: 'tab',
    description: 'See and manage Designations under Access Control.',
  },
  {
    key: 'access.permissions',
    label: 'Permissions',
    group: 'tab',
    description: 'See and manage Permissions under Access Control.',
  },
];
