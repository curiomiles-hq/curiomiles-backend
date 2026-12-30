import type { Model } from 'mongoose';
import type {
  ProductAudience,
  ProductTheme,
} from '../../../../domain/entities/product-option.entity.js';
import type {
  ProductAudienceRepository,
  ProductThemeRepository,
} from '../../../../domain/repositories/product-option.repository.js';
import { ProductAudienceModel, ProductThemeModel } from '../models/product-option.model.js';
import {
  toProductAudienceEntity,
  toProductThemeEntity,
  type ProductOptionRecord,
} from '../mappers/product-option.mapper.js';
import { parseObjectId } from '../object-id.js';

function parseIds(ids: string[]): ReturnType<typeof parseObjectId>[] {
  return ids.map((id) => parseObjectId(id)).filter((id) => id !== null);
}

class OptionRepositoryBase<T extends ProductAudience | ProductTheme> {
  constructor(
    private readonly model: Model<unknown>,
    private readonly toEntity: (record: ProductOptionRecord) => T,
  ) {}

  async list(): Promise<T[]> {
    const docs = await this.model
      .find()
      .sort({ sortOrder: 1, name: 1, _id: 1 })
      .lean<ProductOptionRecord[]>();
    return docs.map(this.toEntity);
  }

  async findById(id: string): Promise<T | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await this.model.findById(objectId).lean<ProductOptionRecord | null>();
    return doc ? this.toEntity(doc) : null;
  }

  async findByIds(ids: string[]): Promise<T[]> {
    const objectIds = parseIds(ids);
    if (objectIds.length === 0) return [];
    const docs = await this.model.find({ _id: { $in: objectIds } }).lean<ProductOptionRecord[]>();
    return docs.map(this.toEntity);
  }

  async findByNameKey(nameKey: string): Promise<T | null> {
    const doc = await this.model.findOne({ nameKey }).lean<ProductOptionRecord | null>();
    return doc ? this.toEntity(doc) : null;
  }

  async save(option: T): Promise<T> {
    const { id, ...fields } = option.toProps();
    if (!id) {
      const created = await this.model.create(fields);
      return this.toEntity(created.toObject() as unknown as ProductOptionRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid product option id: ${id}`);
    }
    const updated = await this.model
      .findByIdAndUpdate(objectId, { $set: fields }, { returnDocument: 'after' })
      .lean<ProductOptionRecord | null>();
    if (!updated) {
      throw new Error(`Product option not found while saving: ${id}`);
    }
    return this.toEntity(updated);
  }
}

export class MongooseProductAudienceRepository implements ProductAudienceRepository {
  private readonly base = new OptionRepositoryBase(ProductAudienceModel, toProductAudienceEntity);

  list(): Promise<ProductAudience[]> {
    return this.base.list();
  }

  findById(id: string): Promise<ProductAudience | null> {
    return this.base.findById(id);
  }

  findByIds(ids: string[]): Promise<ProductAudience[]> {
    return this.base.findByIds(ids);
  }

  findByNameKey(nameKey: string): Promise<ProductAudience | null> {
    return this.base.findByNameKey(nameKey);
  }

  save(audience: ProductAudience): Promise<ProductAudience> {
    return this.base.save(audience);
  }
}

export class MongooseProductThemeRepository implements ProductThemeRepository {
  private readonly base = new OptionRepositoryBase(ProductThemeModel, toProductThemeEntity);

  list(): Promise<ProductTheme[]> {
    return this.base.list();
  }

  findById(id: string): Promise<ProductTheme | null> {
    return this.base.findById(id);
  }

  findByIds(ids: string[]): Promise<ProductTheme[]> {
    return this.base.findByIds(ids);
  }

  findByNameKey(nameKey: string): Promise<ProductTheme | null> {
    return this.base.findByNameKey(nameKey);
  }

  save(theme: ProductTheme): Promise<ProductTheme> {
    return this.base.save(theme);
  }
}
