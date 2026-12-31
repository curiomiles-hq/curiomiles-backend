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
    key: 'media.manage',
    label: 'Media',
    group: 'tab',
    description: 'See the Media tab, create folders, upload images, and select media in forms.',
  },
  {
    key: 'product.manage',
    label: 'Product',
    group: 'tab',
    description: 'See the Product tab and create, edit, and publish products.',
  },
  {
    key: 'destination.read',
    label: 'Destination',
    group: 'tab',
    description:
      'See the Destination module (Overview, Explore, All Places, My Destinations, Categories).',
  },
  {
    key: 'destination.create',
    label: 'Create destinations',
    group: 'action',
    description: 'Create curated destinations and internal geographical places.',
  },
  {
    key: 'destination.update',
    label: 'Edit destinations',
    group: 'action',
    description: 'Edit destinations and submit them for review.',
  },
  {
    key: 'destination.archive',
    label: 'Archive destinations',
    group: 'action',
    description: 'Archive curated destinations.',
  },
  {
    key: 'destination.verify',
    label: 'Verify destinations',
    group: 'action',
    description: 'Verify destinations submitted for review.',
  },
  {
    key: 'destination.publish',
    label: 'Publish destinations',
    group: 'action',
    description: 'Publish verified destinations.',
  },
  {
    key: 'destination.category.manage',
    label: 'Manage destination categories',
    group: 'action',
    description: 'Create, edit, and deactivate destination categories.',
  },
  {
    key: 'destination.import.manage',
    label: 'Manage geo imports',
    group: 'action',
    description: 'Run and manage GeoNames import jobs and see Import Management.',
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
