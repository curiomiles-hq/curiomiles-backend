import type { IdGenerator } from '../application/ports/id-generator.port.js';
import { Department } from '../domain/entities/department.entity.js';
import { Designation } from '../domain/entities/designation.entity.js';
import type { DepartmentRepository } from '../domain/repositories/department.repository.js';
import type { DesignationRepository } from '../domain/repositories/designation.repository.js';

export const DEPARTMENT_SEEDS = [
  'Management',
  'Operations',
  'Supply',
  'Sales',
  'Finance',
  'Technology',
];

export const DESIGNATION_SEEDS = [
  'Founder',
  'Operations Executive',
  'Operations Manager',
  'Supply Manager',
  'Travel Consultant',
  'Finance Executive',
  'Product Designer',
];

export interface AccessSeedMaps {
  departments: Map<string, Department>;
  designations: Map<string, Designation>;
}

function accessKey(name: string): string {
  return name.trim().toLowerCase();
}

export async function ensureDepartment(
  repository: DepartmentRepository,
  idGenerator: IdGenerator,
  departments: Map<string, Department>,
  name: string,
): Promise<Department> {
  const key = accessKey(name);
  const cached = departments.get(key);
  if (cached) {
    return cached;
  }
  const existing = await repository.findByName(name);
  const department =
    existing ?? (await repository.save(Department.create({ name }, idGenerator.generate())));
  departments.set(key, department);
  return department;
}

export async function ensureDesignation(
  repository: DesignationRepository,
  idGenerator: IdGenerator,
  designations: Map<string, Designation>,
  name: string,
): Promise<Designation> {
  const key = accessKey(name);
  const cached = designations.get(key);
  if (cached) {
    return cached;
  }
  const existing = await repository.findByName(name);
  const designation =
    existing ?? (await repository.save(Designation.create({ name }, idGenerator.generate())));
  designations.set(key, designation);
  return designation;
}

export async function seedAccessMasters(
  departmentRepository: DepartmentRepository,
  designationRepository: DesignationRepository,
  idGenerator: IdGenerator,
): Promise<AccessSeedMaps> {
  const departments = new Map<string, Department>();
  const designations = new Map<string, Designation>();

  for (const name of DEPARTMENT_SEEDS) {
    await ensureDepartment(departmentRepository, idGenerator, departments, name);
  }
  for (const name of DESIGNATION_SEEDS) {
    await ensureDesignation(designationRepository, idGenerator, designations, name);
  }

  return { departments, designations };
}
