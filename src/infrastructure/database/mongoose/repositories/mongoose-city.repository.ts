import type { PipelineStage, QueryFilter } from 'mongoose';

import { ConflictError } from '../../../../application/errors/application.error.js';
import type {
  City,
  CityWithDistance,
  DataSource,
} from '../../../../domain/models/reference-data.js';
import type {
  CityRepository,
  ListCitiesOptions,
  NearbyCitiesOptions,
} from '../../../../domain/repositories/city.repository.js';
import type { PageResult } from '../../../../domain/repositories/pagination.js';
import { toCity } from '../mappers/reference.mapper.js';
import {
  CityReferenceModel,
  CustomCityModel,
  type CityDocument,
} from '../models/reference.models.js';
import { isDuplicateKeyError } from '../utils/mongo-errors.js';
import { escapeRegex } from '../utils/regex.js';

const EARTH_RADIUS_KM = 6_371;
const KM_PER_DEGREE_LATITUDE = 111.32;

function buildFilter(options: ListCitiesOptions): QueryFilter<CityDocument> {
  const filter: QueryFilter<CityDocument> = {};

  if (options.country) {
    filter.country = options.country;
  }
  if (options.region) {
    filter.region = options.region;
  }
  if (options.subregion) {
    filter.subregion = options.subregion;
  }
  if (options.admin1) {
    filter.admin1 = options.admin1;
  }
  if (options.search) {
    // Prefix search can use the name index; avoid leading-wildcard scans.
    filter.name = { $regex: `^${escapeRegex(options.search)}`, $options: 'i' };
  }

  return filter;
}

function buildBoundingBox(options: NearbyCitiesOptions): Record<string, unknown> {
  const latDelta = options.radiusKm / KM_PER_DEGREE_LATITUDE;
  const cosLat = Math.max(Math.cos((options.lat * Math.PI) / 180), 0.01);
  const lngDelta = Math.min(options.radiusKm / (KM_PER_DEGREE_LATITUDE * cosLat), 180);

  const bbox: Record<string, unknown> = {
    lat: {
      $gte: Math.max(-90, options.lat - latDelta),
      $lte: Math.min(90, options.lat + latDelta),
    },
  };

  if (lngDelta < 180) {
    const minLng = options.lng - lngDelta;
    const maxLng = options.lng + lngDelta;

    if (minLng < -180) {
      bbox.$or = [
        { lng: { $gte: -180, $lte: maxLng } },
        { lng: { $gte: minLng + 360, $lte: 180 } },
      ];
    } else if (maxLng > 180) {
      bbox.$or = [
        { lng: { $gte: minLng, $lte: 180 } },
        { lng: { $gte: -180, $lte: maxLng - 360 } },
      ];
    } else {
      bbox.lng = { $gte: minLng, $lte: maxLng };
    }
  }

  return bbox;
}

function haversineExpression(lat: number, lng: number): Record<string, unknown> {
  const latRadians = (lat * Math.PI) / 180;
  const lngRadians = (lng * Math.PI) / 180;

  const a = {
    $add: [
      {
        $pow: [
          {
            $sin: {
              $divide: [{ $subtract: [{ $degreesToRadians: '$lat' }, latRadians] }, 2],
            },
          },
          2,
        ],
      },
      {
        $multiply: [
          Math.cos(latRadians),
          { $cos: { $degreesToRadians: '$lat' } },
          {
            $pow: [
              {
                $sin: {
                  $divide: [{ $subtract: [{ $degreesToRadians: '$lng' }, lngRadians] }, 2],
                },
              },
              2,
            ],
          },
        ],
      },
    ],
  };

  return {
    $multiply: [
      EARTH_RADIUS_KM,
      2,
      {
        $atan2: [{ $sqrt: a }, { $sqrt: { $subtract: [1, { $min: [1, a] }] } }],
      },
    ],
  };
}

export class MongooseCityRepository implements CityRepository {
  async list(options: ListCitiesOptions): Promise<PageResult<City>> {
    const filter = buildFilter(options);
    const skip = (options.page - 1) * options.limit;

    const pipeline: PipelineStage[] = [
      { $match: filter },
      { $addFields: { source: 'reference' } },
      {
        $unionWith: {
          coll: 'custom_cities',
          pipeline: [{ $match: filter }, { $addFields: { source: 'custom' } }],
        },
      },
      { $sort: { name: 1, _id: 1 } },
      { $skip: skip },
      { $limit: options.limit },
    ];

    const [documents, referenceTotal, customTotal] = await Promise.all([
      CityReferenceModel.aggregate<CityDocument & { source: DataSource }>(pipeline).exec(),
      CityReferenceModel.countDocuments(filter).exec(),
      CustomCityModel.countDocuments(filter).exec(),
    ]);

    return {
      items: documents.map((document) => toCity(document, document.source)),
      total: referenceTotal + customTotal,
    };
  }

  async findById(id: string): Promise<City | null> {
    const [reference, custom] = await Promise.all([
      CityReferenceModel.findById(id).exec(),
      CustomCityModel.findById(id).exec(),
    ]);

    if (reference) {
      return toCity(reference, 'reference');
    }
    if (custom) {
      return toCity(custom, 'custom');
    }

    return null;
  }

  async findNearby(options: NearbyCitiesOptions): Promise<CityWithDistance[]> {
    const bbox = buildBoundingBox(options);
    const distanceKm = haversineExpression(options.lat, options.lng);

    const pipeline: PipelineStage[] = [
      { $match: bbox },
      { $addFields: { source: 'reference' } },
      {
        $unionWith: {
          coll: 'custom_cities',
          pipeline: [{ $match: bbox }, { $addFields: { source: 'custom' } }],
        },
      },
      { $addFields: { distanceKm } },
      { $match: { distanceKm: { $lte: options.radiusKm } } },
      { $sort: { distanceKm: 1, _id: 1 } },
      { $limit: options.limit },
    ];

    const documents = await CityReferenceModel.aggregate<
      CityDocument & { source: DataSource; distanceKm: number }
    >(pipeline).exec();

    return documents.map((document) => ({
      ...toCity(document, document.source),
      distanceKm: Math.round(document.distanceKm * 100) / 100,
    }));
  }

  async create(city: City): Promise<void> {
    try {
      await CustomCityModel.create({
        _id: city.id,
        name: city.name,
        lat: city.lat,
        lng: city.lng,
        country: city.country,
        region: city.region,
        subregion: city.subregion,
        admin1: city.admin1,
        admin2: city.admin2,
        createdAt: new Date(),
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictError(`City with id "${city.id}" already exists.`, 'CITY_ALREADY_EXISTS');
      }
      throw error;
    }
  }

  async update(id: string, city: City): Promise<void> {
    await CustomCityModel.updateOne(
      { _id: id },
      {
        $set: {
          name: city.name,
          lat: city.lat,
          lng: city.lng,
          country: city.country,
          region: city.region,
          subregion: city.subregion,
          admin1: city.admin1,
          admin2: city.admin2,
        },
      },
    ).exec();
  }

  async delete(id: string): Promise<void> {
    await CustomCityModel.deleteOne({ _id: id }).exec();
  }
}
