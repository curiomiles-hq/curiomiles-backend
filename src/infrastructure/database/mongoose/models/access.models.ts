import mongoose, { Schema } from 'mongoose';

import type {
  AccessStatus,
  InternalUserStatus,
} from '../../../../domain/entities/access-validation.js';

export interface DepartmentDocument {
  _id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface DesignationDocument {
  _id: string;
  name: string;
  code: string;
  description: string | null;
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalRoleDocument {
  _id: string;
  name: string;
  code: string;
  description: string | null;
  permissions: string[];
  status: AccessStatus;
  isSystem: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalGroupDocument {
  _id: string;
  name: string;
  code: string;
  description: string | null;
  roleIds: string[];
  status: AccessStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface InternalUserDocument {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  googleId: string | null;
  departmentId: string | null;
  designationId: string | null;
  roleIds: string[];
  groupIds: string[];
  status: InternalUserStatus;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const accessOptions = { versionKey: false, timestamps: false } as const;

const departmentSchema = new Schema<DepartmentDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive'] as const,
      required: true,
      default: 'active' as const,
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...accessOptions, collection: 'departments' },
);

const designationSchema = new Schema<DesignationDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: null },
    status: {
      type: String,
      enum: ['active', 'inactive'] as const,
      required: true,
      default: 'active' as const,
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...accessOptions, collection: 'designations' },
);

const internalRoleSchema = new Schema<InternalRoleDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: null },
    permissions: { type: [String], default: [] },
    isSystem: { type: Boolean, required: true, default: false },
    status: {
      type: String,
      enum: ['active', 'inactive'] as const,
      required: true,
      default: 'active' as const,
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...accessOptions, collection: 'internal_roles' },
);

const internalGroupSchema = new Schema<InternalGroupDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, trim: true, uppercase: true },
    description: { type: String, default: null },
    roleIds: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['active', 'inactive'] as const,
      required: true,
      default: 'active' as const,
    },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...accessOptions, collection: 'internal_groups' },
);

const internalUserSchema = new Schema<InternalUserDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    googleId: { type: String, default: null },
    departmentId: { type: String, default: null },
    designationId: { type: String, default: null },
    roleIds: { type: [String], default: [] },
    groupIds: { type: [String], default: [] },
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended'] as const,
      required: true,
      default: 'active' as const,
    },
    lastLoginAt: { type: Date, default: null },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  { ...accessOptions, collection: 'internal_users' },
);

departmentSchema.index({ code: 1 }, { unique: true });
departmentSchema.index({ status: 1 });
departmentSchema.index({ name: 1 });

designationSchema.index({ code: 1 }, { unique: true });
designationSchema.index({ status: 1 });
designationSchema.index({ name: 1 });

internalRoleSchema.index({ code: 1 }, { unique: true });
internalRoleSchema.index({ status: 1 });
internalRoleSchema.index({ name: 1 });

internalGroupSchema.index({ code: 1 }, { unique: true });
internalGroupSchema.index({ status: 1 });
internalGroupSchema.index({ name: 1 });

internalUserSchema.index({ email: 1 }, { unique: true });
internalUserSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } },
);
internalUserSchema.index({ departmentId: 1 });
internalUserSchema.index({ designationId: 1 });
internalUserSchema.index({ roleIds: 1 });
internalUserSchema.index({ groupIds: 1 });
internalUserSchema.index({ status: 1 });
internalUserSchema.index({ name: 1 });

export const DepartmentModel = mongoose.model<DepartmentDocument>('Department', departmentSchema);

export const DesignationModel = mongoose.model<DesignationDocument>(
  'Designation',
  designationSchema,
);

export const InternalRoleModel = mongoose.model<InternalRoleDocument>(
  'InternalRole',
  internalRoleSchema,
);

export const InternalGroupModel = mongoose.model<InternalGroupDocument>(
  'InternalGroup',
  internalGroupSchema,
);

export const InternalUserModel = mongoose.model<InternalUserDocument>(
  'InternalUser',
  internalUserSchema,
);
