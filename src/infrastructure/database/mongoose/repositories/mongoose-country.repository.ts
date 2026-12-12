import type { QueryFilter } from 'mongoose';

import type { Country } from '../../../../domain/models/reference-data.js';
import type {
  CountryRepository,
  ListCountriesOptions,
} from '../../../../domain/repositories/country.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toCountry } from '../mappers/reference.mapper.js';
import { CountryReferenceModel, type CountryDocument } from '../models/reference.models.js';
import { escapeRegex } from '../utils/regex.js';

export class MongooseCountryRepository implements CountryRepository {
  async list(options: ListCountriesOptions): Promise<PageResult<Country>> {
    const filter: QueryFilter<CountryDocument> = {};

    if (options.region) {
      filter.region = options.region;
    }
    if (options.subregion) {
      filter.subregion = options.subregion;
    }
    if (options.search) {
      filter.name = { $regex: escapeRegex(options.search), $options: 'i' };
    }

    const skip = (options.page - 1) * options.limit;

    const [documents, total] = await Promise.all([
      CountryReferenceModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(options.limit)
        .exec(),
      CountryReferenceModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map(toCountry),
      total,
    };
  }

  async findById(id: string): Promise<Country | null> {
    const document = await CountryReferenceModel.findById(id).exec();
    return document ? toCountry(document) : null;
  }
}
