import { z } from 'zod';

const identifier = z.string().trim().min(1).max(100);
const accessStatus = z.enum(['active', 'inactive']);
const internalUserStatus = z.enum(['active', 'inactive', 'suspended']);
const code = z.string().trim().min(2).max(30);
const description = z.string().trim().max(500).nullable().optional();

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const statusFilterShape = {
  status: accessStatus.optional(),
};

export const loginInternalUserSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export const changeInternalPasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export const loginWithGoogleSchema = z.object({
  idToken: z.string().trim().min(1).max(10_000),
});

export const listDepartmentsQuerySchema = z.object({
  ...paginationShape,
  ...statusFilterShape,
  q: z.string().trim().min(1).max(100).optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code,
  description,
  status: accessStatus.optional(),
});

export const updateDepartmentSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    code: z.string().trim().min(2).max(30).optional(),
    description,
    status: accessStatus.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

export const listDesignationsQuerySchema = z.object({
  ...paginationShape,
  ...statusFilterShape,
  q: z.string().trim().min(1).max(100).optional(),
});

export const createDesignationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code,
  description,
  status: accessStatus.optional(),
});

export const updateDesignationSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    code: z.string().trim().min(2).max(30).optional(),
    description,
    status: accessStatus.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

export const listInternalRolesQuerySchema = z.object({
  ...paginationShape,
  ...statusFilterShape,
  q: z.string().trim().min(1).max(100).optional(),
});

export const createInternalRoleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code,
  description,
  permissions: z.array(z.string().trim().min(1).max(100)).max(50),
  status: accessStatus.optional(),
});

export const updateInternalRoleSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    code: z.string().trim().min(2).max(30).optional(),
    description,
    permissions: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
    status: accessStatus.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

export const listInternalGroupsQuerySchema = z.object({
  ...paginationShape,
  ...statusFilterShape,
  q: z.string().trim().min(1).max(100).optional(),
});

export const createInternalGroupSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code,
  description,
  roleIds: z.array(identifier).max(50).optional(),
  status: accessStatus.optional(),
});

export const updateInternalGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    code: z.string().trim().min(2).max(30).optional(),
    description,
    roleIds: z.array(identifier).max(50).optional(),
    status: accessStatus.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

export const listInternalUsersQuerySchema = z.object({
  ...paginationShape,
  q: z.string().trim().min(1).max(100).optional(),
  department: identifier.optional(),
  designation: identifier.optional(),
  role: identifier.optional(),
  group: identifier.optional(),
  status: internalUserStatus.optional(),
});

export const createInternalUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email(),
  password: z.string().min(8).max(128),
  departmentId: identifier.nullable().optional(),
  designationId: identifier.nullable().optional(),
  roleIds: z.array(identifier).max(50).optional(),
  groupIds: z.array(identifier).max(50).optional(),
  status: internalUserStatus.optional(),
});

export const updateInternalUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.email().optional(),
    departmentId: identifier.nullable().optional(),
    designationId: identifier.nullable().optional(),
    roleIds: z.array(identifier).max(50).optional(),
    groupIds: z.array(identifier).max(50).optional(),
    status: internalUserStatus.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });

export const resetInternalUserPasswordSchema = z.object({
  newPassword: z.string().min(8).max(128),
});
