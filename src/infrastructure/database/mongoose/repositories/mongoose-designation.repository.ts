import type { Designation } from '../../../../domain/entities/designation.entity.js';
import type { DesignationRepository } from '../../../../domain/repositories/designation.repository.js';
import { DesignationModel } from '../models/designation.model.js';
import { PermissionRuleModel } from '../models/permission-rule.model.js';
import { UserModel } from '../models/user.model.js';
import { toDesignationEntity, type DesignationRecord } from '../mappers/designation.mapper.js';

export class MongooseDesignationRepository implements DesignationRepository {
  async list(): Promise<Designation[]> {
    const docs = await DesignationModel.find().sort({ name: 1 }).lean<DesignationRecord[]>();
    return docs.map(toDesignationEntity);
  }

  async findById(id: string): Promise<Designation | null> {
    const doc = await DesignationModel.findOne({ id }).lean<DesignationRecord | null>();
    return doc ? toDesignationEntity(doc) : null;
  }

  async findByName(name: string): Promise<Designation | null> {
    const doc = await DesignationModel.findOne({
      nameKey: name.trim().toLowerCase(),
    }).lean<DesignationRecord | null>();
    return doc ? toDesignationEntity(doc) : null;
  }

  async save(designation: Designation): Promise<Designation> {
    const props = designation.toProps();
    await DesignationModel.updateOne(
      { id: props.id },
      { $set: { ...props, nameKey: props.name.trim().toLowerCase() } },
      { upsert: true },
    );
    return designation;
  }

  async isInUse(id: string): Promise<boolean> {
    const [user, rule] = await Promise.all([
      UserModel.exists({ designationId: id }),
      PermissionRuleModel.exists({ targetType: 'designation', targetId: id }),
    ]);
    return Boolean(user || rule);
  }

  async remove(id: string): Promise<void> {
    await DesignationModel.deleteOne({ id });
  }
}
