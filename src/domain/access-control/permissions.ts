export const WILDCARD_PERMISSION = '*';

export const PERMISSIONS = {
  USERS_READ: 'internal.users.read',
  USERS_MANAGE: 'internal.users.manage',
  DEPARTMENTS_READ: 'internal.departments.read',
  DEPARTMENTS_MANAGE: 'internal.departments.manage',
  DESIGNATIONS_READ: 'internal.designations.read',
  DESIGNATIONS_MANAGE: 'internal.designations.manage',
  ROLES_READ: 'internal.roles.read',
  ROLES_MANAGE: 'internal.roles.manage',
  GROUPS_READ: 'internal.groups.read',
  GROUPS_MANAGE: 'internal.groups.manage',
  CRM_READ: 'internal.crm.read',
  CRM_MANAGE: 'internal.crm.manage',
  TRIPS_READ: 'internal.trips.read',
  TRIPS_MANAGE: 'internal.trips.manage',
  SERVICES_READ: 'internal.services.read',
  SERVICES_MANAGE: 'internal.services.manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface PermissionCatalogEntry {
  code: Permission;
  description: string;
}

export const PERMISSION_CATALOG: readonly PermissionCatalogEntry[] = [
  { code: PERMISSIONS.USERS_READ, description: 'Read internal users' },
  {
    code: PERMISSIONS.USERS_MANAGE,
    description: 'Create, update, reset, and deactivate internal users',
  },
  { code: PERMISSIONS.DEPARTMENTS_READ, description: 'Read departments' },
  {
    code: PERMISSIONS.DEPARTMENTS_MANAGE,
    description: 'Create, update, and deactivate departments',
  },
  { code: PERMISSIONS.DESIGNATIONS_READ, description: 'Read designations' },
  {
    code: PERMISSIONS.DESIGNATIONS_MANAGE,
    description: 'Create, update, and deactivate designations',
  },
  { code: PERMISSIONS.ROLES_READ, description: 'Read roles and the permission catalog' },
  { code: PERMISSIONS.ROLES_MANAGE, description: 'Create, update, and deactivate roles' },
  { code: PERMISSIONS.GROUPS_READ, description: 'Read groups' },
  { code: PERMISSIONS.GROUPS_MANAGE, description: 'Create, update, and deactivate groups' },
  { code: PERMISSIONS.CRM_READ, description: 'Read CRM fresh leads and opportunities' },
  {
    code: PERMISSIONS.CRM_MANAGE,
    description: 'Create and update CRM records',
  },
  { code: PERMISSIONS.TRIPS_READ, description: 'Read the trip catalogue' },
  {
    code: PERMISSIONS.TRIPS_MANAGE,
    description: 'Create and update trip catalogue records',
  },
  { code: PERMISSIONS.SERVICES_READ, description: 'Read service inventory records' },
  {
    code: PERMISSIONS.SERVICES_MANAGE,
    description: 'Create and update service inventory records',
  },
];

export const ALL_PERMISSIONS: readonly Permission[] = PERMISSION_CATALOG.map((entry) => entry.code);

export function isPermission(value: string): value is Permission {
  return (ALL_PERMISSIONS as readonly string[]).includes(value);
}

export function hasPermission(granted: readonly string[], required: string): boolean {
  return granted.includes(WILDCARD_PERMISSION) || granted.includes(required);
}
