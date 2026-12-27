import { Schema, model } from 'mongoose';

const permissionRuleSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    targetType: { type: String, required: true, index: true },
    targetId: { type: String, required: true, index: true },
    permissions: { type: [String], default: [] },
  },
  { collection: 'permission_rules', timestamps: true },
);

permissionRuleSchema.index({ targetType: 1, targetId: 1 }, { unique: true });

export const PermissionRuleModel = model('PermissionRule', permissionRuleSchema);
