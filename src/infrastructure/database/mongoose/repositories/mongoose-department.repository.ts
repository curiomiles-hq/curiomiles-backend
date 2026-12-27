import type { Department } from '../../../../domain/entities/department.entity.js';
import type { DepartmentRepository } from '../../../../domain/repositories/department.repository.js';
import { DepartmentModel } from '../models/department.model.js';
import { PermissionRuleModel } from '../models/permission-rule.model.js';
import { UserModel } from '../models/user.model.js';
import { toDepartmentEntity, type DepartmentRecord } from '../mappers/department.mapper.js';

export class MongooseDepartmentRepository implements DepartmentRepository {
  async list(): Promise<Department[]> {
    const docs = await DepartmentModel.find().sort({ name: 1 }).lean<DepartmentRecord[]>();
    return docs.map(toDepartmentEntity);
  }

  async findById(id: string): Promise<Department | null> {
    const doc = await DepartmentModel.findOne({ id }).lean<DepartmentRecord | null>();
    return doc ? toDepartmentEntity(doc) : null;
  }

  async findByName(name: string): Promise<Department | null> {
    const doc = await DepartmentModel.findOne({
      nameKey: name.trim().toLowerCase(),
    }).lean<DepartmentRecord | null>();
    return doc ? toDepartmentEntity(doc) : null;
  }

  async save(department: Department): Promise<Department> {
    const props = department.toProps();
    await DepartmentModel.updateOne(
      { id: props.id },
      { $set: { ...props, nameKey: props.name.trim().toLowerCase() } },
      { upsert: true },
    );
    return department;
  }

  async isInUse(id: string): Promise<boolean> {
    const [user, rule] = await Promise.all([
      UserModel.exists({ departmentId: id }),
      PermissionRuleModel.exists({ targetType: 'department', targetId: id }),
    ]);
    return Boolean(user || rule);
  }

  async remove(id: string): Promise<void> {
    await DepartmentModel.deleteOne({ id });
  }
}
