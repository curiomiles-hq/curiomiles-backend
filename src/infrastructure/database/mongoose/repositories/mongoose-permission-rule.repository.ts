import type { PermissionRule } from '../../../../domain/entities/permission-rule.entity.js';
import type { PermissionTargetType } from '../../../../domain/entities/permission-rule.entity.js';
import type { PermissionRuleRepository } from '../../../../domain/repositories/permission-rule.repository.js';
import { PermissionRuleModel } from '../models/permission-rule.model.js';
import {
  toPermissionRuleEntity,
  type PermissionRuleRecord,
} from '../mappers/permission-rule.mapper.js';
import { parseObjectId } from '../object-id.js';

export class MongoosePermissionRuleRepository implements PermissionRuleRepository {
  async listAll(): Promise<PermissionRule[]> {
    const docs = await PermissionRuleModel.find()
      .sort({ targetType: 1, targetId: 1 })
      .lean<PermissionRuleRecord[]>();
    return docs.map(toPermissionRuleEntity);
  }

  async findByTarget(
    targetType: PermissionTargetType,
    targetId: string,
  ): Promise<PermissionRule | null> {
    const doc = await PermissionRuleModel.findOne({
      targetType,
      targetId,
    }).lean<PermissionRuleRecord | null>();
    return doc ? toPermissionRuleEntity(doc) : null;
  }

  async save(rule: PermissionRule): Promise<PermissionRule> {
    const { id, ...fields } = rule.toProps();
    if (!id) {
      const created = await PermissionRuleModel.create(fields);
      return toPermissionRuleEntity(created.toObject() as unknown as PermissionRuleRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid permission rule id: ${id}`);
    }
    const updated = await PermissionRuleModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<PermissionRuleRecord | null>();
    if (!updated) {
      throw new Error(`Permission rule not found while saving: ${id}`);
    }
    return toPermissionRuleEntity(updated);
  }
}
