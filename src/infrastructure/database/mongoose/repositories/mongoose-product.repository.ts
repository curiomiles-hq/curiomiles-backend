import type { QueryFilter } from 'mongoose';
import type { Product } from '../../../../domain/entities/product.entity.js';
import type {
  ProductListQuery,
  ProductListResult,
  ProductRepository,
} from '../../../../domain/repositories/product.repository.js';
import { ProductModel } from '../models/product.model.js';
import { toProductEntity, type ProductRecord } from '../mappers/product.mapper.js';
import { parseObjectId } from '../object-id.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export class MongooseProductRepository implements ProductRepository {
  async list(query: ProductListQuery): Promise<ProductListResult> {
    const filter: QueryFilter<ProductRecord> = {};
    if (query.q) {
      const regex = { $regex: escapeRegex(query.q), $options: 'i' };
      filter.$or = [{ title: regex }, { slug: regex }, { productCode: regex }];
    }
    if (query.lifecycle) filter.lifecycle = query.lifecycle;
    if (query.visibility) filter.visibility = query.visibility;
    if (query.operatedBy) filter.operatedBy = query.operatedBy;
    if (query.productType) filter.productType = query.productType;
    if (query.departureMode) filter.departureMode = query.departureMode;
    if (query.destinationId) filter.destinationIds = query.destinationId;
    if (query.audienceId) filter.audienceIds = query.audienceId;
    if (query.themeId) filter.themeIds = query.themeId;

    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      ProductModel.find(filter as never)
        .sort({ updatedAt: -1, _id: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean<ProductRecord[]>(),
      ProductModel.countDocuments(filter as never),
    ]);
    return { items: docs.map(toProductEntity), total };
  }

  async findById(id: string): Promise<Product | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await ProductModel.findById(objectId).lean<ProductRecord | null>();
    return doc ? toProductEntity(doc) : null;
  }

  async findBySlug(slug: string): Promise<Product | null> {
    const doc = await ProductModel.findOne({ slug }).lean<ProductRecord | null>();
    return doc ? toProductEntity(doc) : null;
  }

  async findByProductCodeKey(productCodeKey: string): Promise<Product | null> {
    const doc = await ProductModel.findOne({ productCodeKey }).lean<ProductRecord | null>();
    return doc ? toProductEntity(doc) : null;
  }

  async save(product: Product): Promise<Product> {
    const { id, ...fields } = product.toProps();
    if (!id) {
      const created = await ProductModel.create(fields);
      return toProductEntity(created.toObject() as unknown as ProductRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid product id: ${id}`);
    }
    const updated = await ProductModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<ProductRecord | null>();
    if (!updated) {
      throw new Error(`Product not found while saving: ${id}`);
    }
    return toProductEntity(updated);
  }
}
