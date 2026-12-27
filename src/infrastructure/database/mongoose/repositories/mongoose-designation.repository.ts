import type { Designation } from '../../../../domain/entities/designation.entity.js';
import type { DesignationRepository } from '../../../../domain/repositories/designation.repository.js';
import { DesignationModel } from '../models/designation.model.js';
import { PermissionRuleModel } from '../models/permission-rule.model.js';
import { UserModel } from '../models/user.model.js';
import { toDesignationEntity, type DesignationRecord } from '../mappers/designation.mapper.js';
import { parseObjectId } from '../object-id.js';

export class MongooseDesignationRepository implements DesignationRepository {
  async list(): Promise<Designation[]> {
    const docs = await DesignationModel.find().sort({ name: 1 }).lean<DesignationRecord[]>();
    return docs.map(toDesignationEntity);
  }

  async findById(id: string): Promise<Designation | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await DesignationModel.findById(objectId).lean<DesignationRecord | null>();
    return doc ? toDesignationEntity(doc) : null;
  }

  async findByName(name: string): Promise<Designation | null> {
    const doc = await DesignationModel.findOne({
      nameKey: name.trim().toLowerCase(),
    }).lean<DesignationRecord | null>();
    return doc ? toDesignationEntity(doc) : null;
  }

  async save(designation: Designation): Promise<Designation> {
    const { id, ...fields } = designation.toProps();
    const documentFields = { ...fields, nameKey: fields.name.trim().toLowerCase() };
    if (!id) {
      const created = await DesignationModel.create(documentFields);
      return toDesignationEntity(created.toObject() as unknown as DesignationRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid designation id: ${id}`);
    }
    const updated = await DesignationModel.findByIdAndUpdate(
      objectId,
      { $set: documentFields },
      { returnDocument: 'after' },
    ).lean<DesignationRecord | null>();
    if (!updated) {
      throw new Error(`Designation not found while saving: ${id}`);
    }
    return toDesignationEntity(updated);
  }

  async isInUse(id: string): Promise<boolean> {
    const [user, rule] = await Promise.all([
      UserModel.exists({ designationId: id }),
      PermissionRuleModel.exists({ targetType: 'designation', targetId: id }),
    ]);
    return Boolean(user || rule);
  }

  async remove(id: string): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return;
    }
    await DesignationModel.deleteOne({ _id: objectId });
  }
}
