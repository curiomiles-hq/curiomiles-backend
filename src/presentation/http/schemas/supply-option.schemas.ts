import { z } from 'zod';
import { SUPPLY_OPTION_CATEGORIES } from '../../../domain/entities/supply-option.entity.js';

export const createSupplyOptionBodySchema = z.object({
  category: z.enum(SUPPLY_OPTION_CATEGORIES),
  name: z.string().trim().min(1).max(60),
});

export const updateSupplyOptionBodySchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const supplyOptionIdParamSchema = z.object({
  id: z.string().trim().min(1),
});
