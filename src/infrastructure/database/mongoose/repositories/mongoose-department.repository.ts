import type { Department } from '../../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../../domain/repositories/department.repository.js';
import { DepartmentModel } from '../models/department.model.js';
import { PermissionRuleModel } from '../models/permission-rule.model.js';
import { UserModel } from '../models/user.model.js';
import { toDepartmentEntity, type DepartmentRecord } from '../mappers/department.mapper.js';
import { parseObjectId } from '../object-id.js';

export class MongooseDepartmentRepository implements DepartmentRepository {
  async list(): Promise<Department[]> {
    const docs = await DepartmentModel.find().sort({ name: 1 }).lean<DepartmentRecord[]>();
    return docs.map(toDepartmentEntity);
  }

  async findById(id: string): Promise<Department | null> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return null;
    }
    const doc = await DepartmentModel.findById(objectId).lean<DepartmentRecord | null>();
    return doc ? toDepartmentEntity(doc) : null;
  }

  async findByName(name: string): Promise<Department | null> {
    const doc = await DepartmentModel.findOne({
      nameKey: name.trim().toLowerCase(),
    }).lean<DepartmentRecord | null>();
    return doc ? toDepartmentEntity(doc) : null;
  }

  async save(department: Department): Promise<Department> {
    const { id, ...fields } = department.toProps();
    const documentFields = { ...fields, nameKey: fields.name.trim().toLowerCase() };
    if (!id) {
      const created = await DepartmentModel.create(documentFields);
      return toDepartmentEntity(created.toObject() as unknown as DepartmentRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid department id: ${id}`);
    }
    const updated = await DepartmentModel.findByIdAndUpdate(
      objectId,
      { $set: documentFields },
      { returnDocument: 'after' },
    ).lean<DepartmentRecord | null>();
    if (!updated) {
      throw new Error(`Department not found while saving: ${id}`);
    }
    return toDepartmentEntity(updated);
  }

  async isInUse(id: string): Promise<boolean> {
    const [user, rule] = await Promise.all([
      UserModel.exists({ departmentId: id }),
      PermissionRuleModel.exists({ targetType: 'department', targetId: id }),
    ]);
    return Boolean(user || rule);
  }

  async remove(id: string): Promise<void> {
    const objectId = parseObjectId(id);
    if (!objectId) {
      return;
    }
    await DepartmentModel.deleteOne({ _id: objectId });
  }
}
