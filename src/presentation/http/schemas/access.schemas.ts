import { z } from 'zod';
import {
  PERMISSION_KEYS,
  PERMISSION_TARGET_TYPES,
} from '../../../domain/entities/permission-rule.entity.js';

export const taxonomyNameBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const taxonomyIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const setPermissionRuleBodySchema = z.object({
  targetType: z.enum(PERMISSION_TARGET_TYPES),
  targetId: z.string().trim().min(1).max(100),
  permissions: z.array(z.enum(PERMISSION_KEYS)).max(50),
});

export const accessUserIdParamSchema = z.object({
  userId: z.string().trim().min(1),
});
