import type { Designation } from '../entities/designation.entity.js';

export interface DesignationRepository {
  list(): Promise<Designation[]>;
  findById(id: string): Promise<Designation | null>;
  findByName(name: string): Promise<Designation | null>;
  save(designation: Designation): Promise<Designation>;
  isInUse(id: string): Promise<boolean>;
  remove(id: string): Promise<void>;
}
