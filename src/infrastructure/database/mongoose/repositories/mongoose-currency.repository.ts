import type { QueryFilter } from 'mongoose';

import { ConflictError } from '../../../../application/errors/application.error.js';
import type { Currency } from '../../../../domain/models/reference-data.js';
import type {
  CurrencyRepository,
  ListCurrenciesOptions,
} from '../../../../domain/repositories/currency.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toCurrency } from '../mappers/reference.mapper.js';
import {
  CurrencyReferenceModel,
  CustomCurrencyModel,
  type CurrencyDocument,
} from '../models/reference.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

function buildFilter(search?: string): QueryFilter<CurrencyDocument> {
  if (!search) {
    return {};
  }

  const pattern = { $regex: escapeRegex(search), $options: 'i' };
  return { $or: [{ _id: pattern }, { name: pattern }] };
}

export class MongooseCurrencyRepository implements CurrencyRepository {
  async list(options: ListCurrenciesOptions): Promise<PageResult<Currency>> {
    const filter = buildFilter(options.search);

    const [referenceDocuments, customDocuments] = await Promise.all([
      CurrencyReferenceModel.find(filter).exec(),
      CustomCurrencyModel.find(filter).exec(),
    ]);

    const items = [
      ...referenceDocuments.map((document) => toCurrency(document, 'reference')),
      ...customDocuments.map((document) => toCurrency(document, 'custom')),
    ].sort((left, right) => left.id.localeCompare(right.id));

    const start = (options.page - 1) * options.limit;

    return {
      items: items.slice(start, start + options.limit),
      total: items.length,
    };
  }

  async findById(id: string): Promise<Currency | null> {
    const [reference, custom] = await Promise.all([
      CurrencyReferenceModel.findById(id).exec(),
      CustomCurrencyModel.findById(id).exec(),
    ]);

    if (reference) {
      return toCurrency(reference, 'reference');
    }
    if (custom) {
      return toCurrency(custom, 'custom');
    }

    return null;
  }

  async findByIds(ids: string[]): Promise<Currency[]> {
    if (ids.length === 0) {
      return [];
    }

    const [referenceDocuments, customDocuments] = await Promise.all([
      CurrencyReferenceModel.find({ _id: { $in: ids } }).exec(),
      CustomCurrencyModel.find({ _id: { $in: ids } }).exec(),
    ]);

    return [
      ...referenceDocuments.map((document) => toCurrency(document, 'reference')),
      ...customDocuments.map((document) => toCurrency(document, 'custom')),
    ];
  }

  async exists(id: string): Promise<boolean> {
    return (await this.findById(id)) !== null;
  }

  async create(currency: Currency): Promise<void> {
    try {
      await CustomCurrencyModel.create({
        _id: currency.id,
        name: currency.name,
        native: currency.native,
        symbol: currency.symbol,
        symbolNative: currency.symbolNative,
        numeric: currency.numeric,
        decimals: currency.decimals,
        createdAt: new Date(),
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(
          `Currency with code "${currency.id}" already exists.`,
          'CURRENCY_ALREADY_EXISTS',
        );
      }
      throw error;
    }
  }
}
