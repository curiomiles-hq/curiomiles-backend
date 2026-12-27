import type { PipelineStage, QueryFilter, Types } from 'mongoose';
import type { Country } from '../../../../domain/entities/country.entity.js';
import type { GeoPlace } from '../../../../domain/entities/geo-place.entity.js';
import type {
  GeoFeatureClassRecord,
  GeoFeatureCodeRecord,
  GeoNearbyHit,
  GeoNearbyQuery,
  GeoPlaceChildrenQuery,
  GeoPlaceFilters,
  GeoPlaceListQuery,
  GeoPlaceNameRecord,
  GeoPlaceRelationRecord,
  GeoRepository,
  GeoSearchPage,
  GeoSearchQuery,
  GeoStats,
} from '../../../../domain/repositories/geo.repository.js';
import {
  escapeRegexLiteral,
  levenshteinDistance,
  normalizeGeoText,
  tokenizeGeoText,
} from '../../../../domain/services/geo-text.js';
import { CountryModel } from '../models/country.model.js';
import { GeoFeatureClassModel } from '../models/geo-feature-class.model.js';
import { GeoFeatureCodeModel } from '../models/geo-feature-code.model.js';
import { GeoPlaceModel } from '../models/geo-place.model.js';
import { GeoPlaceNameModel } from '../models/geo-place-name.model.js';
import { GeoPlaceRelationModel } from '../models/geo-place-relation.model.js';
import {
  toCountryEntity,
  toGeoPlaceEntity,
  type CountryRecord,
  type GeoFeatureClassRow,
  type GeoFeatureCodeRow,
  type GeoPlaceNameRow,
  type GeoPlaceRecord,
  type GeoPlaceRelationRow,
} from '../mappers/geo.mapper.js';
import { parseObjectId } from '../object-id.js';

interface SearchHitRow extends GeoPlaceRecord {
  score: number;
}

function toObjectIds(ids: string[]): Types.ObjectId[] {
  return ids
    .map((id) => parseObjectId(id))
    .filter((value): value is Types.ObjectId => value !== null);
}

function buildBaseFilter(query: GeoPlaceFilters): QueryFilter<GeoPlaceRecord> {
  const filter: QueryFilter<GeoPlaceRecord> = {};
  if (query.featureClass) filter.featureClass = query.featureClass;
  if (query.featureCode) filter.featureCode = query.featureCode;
  if (query.countryCode) filter.countryCode = query.countryCode.toUpperCase();
  if (query.admin1Code) filter.admin1Code = query.admin1Code;
  if (query.admin2Code) filter.admin2Code = query.admin2Code;
  if (query.dataSource) {
    filter.dataSource = query.dataSource as GeoPlaceRecord['dataSource'];
  }
  if (query.verificationStatus) {
    filter.verificationStatus = query.verificationStatus as GeoPlaceRecord['verificationStatus'];
  }
  return filter;
}

function combineFilters(
  base: QueryFilter<GeoPlaceRecord>,
  condition: QueryFilter<GeoPlaceRecord>,
): QueryFilter<GeoPlaceRecord> {
  const hasBase = Object.keys(base).length > 0;
  if (!hasBase) return condition;
  return { $and: [base, condition] };
}

function appearsPrefix(value: string, normalizedQuery: string): boolean {
  return value.startsWith(normalizedQuery);
}

export class MongooseGeoRepository implements GeoRepository {
  async listPlaces(query: GeoPlaceListQuery): Promise<{ items: GeoPlace[]; total: number }> {
    const filter = buildBaseFilter(query);
    if (query.q?.trim()) {
      const qNorm = normalizeGeoText(query.q);
      if (qNorm) {
        const escaped = escapeRegexLiteral(qNorm);
        filter.$or = [
          { normalizedName: qNorm },
          { normalizedName: { $regex: `^${escaped}` } },
          { normalizedAsciiName: qNorm },
          { normalizedAsciiName: { $regex: `^${escaped}` } },
          { nameTokens: { $all: tokenizeGeoText(qNorm) } },
        ];
      }
    }
    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      GeoPlaceModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<GeoPlaceRecord[]>(),
      GeoPlaceModel.countDocuments(filter),
    ]);
    return { items: docs.map(toGeoPlaceEntity), total };
  }

  private async findAlternateMatches(
    qNorm: string,
    terms: string[],
  ): Promise<{
    ids: string[];
    exactIds: Set<string>;
    matchedNames: Map<string, string>;
  }> {
    const escaped = escapeRegexLiteral(qNorm);
    const conditions: QueryFilter<GeoPlaceNameRow>[] = [
      { normalizedName: qNorm },
      { normalizedName: { $regex: `^${escaped}` } },
    ];
    if (terms.length > 0) {
      conditions.push({ nameTokens: { $all: terms } });
    }
    const rows = await GeoPlaceNameModel.find({ $or: conditions })
      .select({ geoPlaceId: 1, normalizedName: 1, name: 1 })
      .limit(1000)
      .lean<Array<Pick<GeoPlaceNameRow, '_id' | 'geoPlaceId' | 'normalizedName' | 'name'>>>();
    const ids = new Set<string>();
    const exactIds = new Set<string>();
    const matchedNames = new Map<string, string>();
    for (const row of rows) {
      ids.add(row.geoPlaceId);
      if (row.normalizedName === qNorm) exactIds.add(row.geoPlaceId);
      if (!matchedNames.has(row.geoPlaceId)) matchedNames.set(row.geoPlaceId, row.name);
    }
    return { ids: Array.from(ids), exactIds, matchedNames };
  }

  async searchPlaces(query: GeoSearchQuery): Promise<GeoSearchPage> {
    const baseFilter = buildBaseFilter(query);
    if (query.linkedPlaceIds) {
      const linkedIds = toObjectIds(query.linkedPlaceIds);
      if (linkedIds.length === 0) {
        return { items: [], total: 0, fuzzy: false };
      }
      baseFilter._id = { $in: linkedIds };
    }
    const rawQ = query.q?.trim() ?? '';
    const qNorm = normalizeGeoText(rawQ);
    if (!qNorm) {
      const skip = (query.page - 1) * query.limit;
      const [docs, total] = await Promise.all([
        GeoPlaceModel.find(baseFilter)
          .sort({ population: -1, name: 1, _id: 1 })
          .skip(skip)
          .limit(query.limit)
          .lean<GeoPlaceRecord[]>(),
        GeoPlaceModel.countDocuments(baseFilter),
      ]);
      return {
        items: docs.map((doc) => ({ place: toGeoPlaceEntity(doc), score: 0, matchedName: null })),
        total,
        fuzzy: false,
      };
    }

    const terms = tokenizeGeoText(qNorm);
    const escaped = escapeRegexLiteral(qNorm);
    const alternate = await this.findAlternateMatches(qNorm, terms);
    const alternateIds = toObjectIds(alternate.ids);
    const alternateExactIds = toObjectIds(Array.from(alternate.exactIds));

    const primaryConditions: QueryFilter<GeoPlaceRecord>[] = [
      { normalizedName: qNorm },
      { normalizedName: { $regex: `^${escaped}` } },
      { normalizedAsciiName: qNorm },
      { normalizedAsciiName: { $regex: `^${escaped}` } },
    ];
    if (terms.length > 0) {
      primaryConditions.push({ nameTokens: { $all: terms } });
    }
    if (alternateIds.length > 0) {
      primaryConditions.push({ _id: { $in: alternateIds } });
    }
    const filter = combineFilters(baseFilter, { $or: primaryConditions });

    const prefixLength = qNorm.length;
    let expression: unknown = 20;
    if (alternateIds.length > 0) {
      expression = {
        $cond: [{ $in: ['$_id', alternateIds] }, 55, expression],
      };
    }
    expression = {
      $cond: [
        { $eq: [{ $substrCP: ['$normalizedAsciiName', 0, prefixLength] }, qNorm] },
        75,
        expression,
      ],
    };
    expression = {
      $cond: [
        { $eq: [{ $substrCP: ['$normalizedName', 0, prefixLength] }, qNorm] },
        80,
        expression,
      ],
    };
    if (alternateExactIds.length > 0) {
      expression = {
        $cond: [{ $in: ['$_id', alternateExactIds] }, 90, expression],
      };
    }
    expression = {
      $cond: [{ $eq: ['$normalizedName', qNorm] }, 100, expression],
    };
    expression = {
      $cond: [{ $eq: ['$featureClass', 'P'] }, { $add: [expression as never, 5] }, expression],
    };

    const skip = (query.page - 1) * query.limit;
    const pipeline: PipelineStage[] = [
      { $match: filter },
      {
        $addFields: {
          score: expression as never,
        },
      },
      { $sort: { score: -1, population: -1, name: 1, _id: 1 } },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: query.limit }],
          meta: [{ $count: 'total' }],
        },
      },
    ];

    const [facet] = await GeoPlaceModel.aggregate<{
      data: SearchHitRow[];
      meta: Array<{ total: number }>;
    }>(pipeline);
    const total = facet?.meta[0]?.total ?? 0;
    if (total > 0) {
      const items = (facet?.data ?? []).map((doc) => {
        const place = toGeoPlaceEntity(doc);
        const id = place.id;
        const props = place.toProps();
        const matchedName =
          props.normalizedName === qNorm ||
          props.normalizedAsciiName === qNorm ||
          appearsPrefix(props.normalizedName, qNorm) ||
          appearsPrefix(props.normalizedAsciiName, qNorm) ||
          (terms.length > 0 && terms.every((term) => props.nameTokens.includes(term)))
            ? props.name
            : (alternate.matchedNames.get(id) ?? null);
        return { place, score: doc.score, matchedName };
      });
      return { items, total, fuzzy: false };
    }

    if (terms.length > 1) {
      const relaxed = await this.searchPlaces({ ...query, q: terms[0] ?? qNorm });
      if (relaxed.total > 0) {
        return relaxed;
      }
    }

    if (qNorm.length >= 4) {
      const prefix = qNorm.slice(0, Math.min(3, qNorm.length));
      const prefixEscaped = escapeRegexLiteral(prefix);
      const fuzzyFilter = combineFilters(baseFilter, {
        $or: [
          { normalizedName: { $regex: `^${prefixEscaped}` } },
          { normalizedAsciiName: { $regex: `^${prefixEscaped}` } },
        ],
      });
      const candidates = await GeoPlaceModel.find(fuzzyFilter)
        .sort({ population: -1, name: 1 })
        .limit(100)
        .lean<GeoPlaceRecord[]>();
      const maxDistance = qNorm.length <= 5 ? 2 : 3;
      const scored = candidates
        .map((doc) => {
          const place = toGeoPlaceEntity(doc);
          const props = place.toProps();
          const distance = Math.min(
            levenshteinDistance(qNorm, props.normalizedName),
            levenshteinDistance(qNorm, props.normalizedAsciiName || props.normalizedName),
          );
          return { place, distance };
        })
        .filter((item) => item.distance <= maxDistance)
        .sort((left, right) => {
          if (left.distance !== right.distance) return left.distance - right.distance;
          return right.place.toProps().population - left.place.toProps().population;
        });
      const pageItems = scored.slice(skip, skip + query.limit);
      return {
        items: pageItems.map((item) => ({
          place: item.place,
          score: 100 - item.distance,
          matchedName: item.place.toProps().name,
        })),
        total: scored.length,
        fuzzy: scored.length > 0,
      };
    }

    return { items: [], total: 0, fuzzy: false };
  }

  async searchNearby(query: GeoNearbyQuery): Promise<GeoNearbyHit[]> {
    const match: QueryFilter<GeoPlaceRecord> = {};
    if (query.featureClass) match.featureClass = query.featureClass;
    if (query.featureCode) match.featureCode = query.featureCode;
    if (query.countryCode) match.countryCode = query.countryCode.toUpperCase();
    const pipeline: PipelineStage[] = [
      {
        $geoNear: {
          near: { type: 'Point', coordinates: [query.longitude, query.latitude] },
          distanceField: 'distanceMeters',
          maxDistance: query.radiusKm * 1000,
          query: match as Record<string, unknown>,
          spherical: true,
        },
      } as unknown as PipelineStage,
      { $limit: query.limit },
    ];
    const docs = await GeoPlaceModel.aggregate<GeoPlaceRecord & { distanceMeters: number }>(
      pipeline,
    );
    return docs.map((doc) => ({
      place: toGeoPlaceEntity(doc),
      distanceKm: Math.round((doc.distanceMeters / 1000) * 100) / 100,
    }));
  }

  async findPlaceById(id: string): Promise<GeoPlace | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await GeoPlaceModel.findById(objectId).lean<GeoPlaceRecord | null>();
    return doc ? toGeoPlaceEntity(doc) : null;
  }

  async findPlacesByIds(ids: string[]): Promise<GeoPlace[]> {
    const objectIds = toObjectIds(ids);
    if (objectIds.length === 0) return [];
    const docs = await GeoPlaceModel.find({ _id: { $in: objectIds } }).lean<GeoPlaceRecord[]>();
    return docs.map(toGeoPlaceEntity);
  }

  async savePlace(place: GeoPlace): Promise<GeoPlace> {
    const { id, ...props } = place.toProps();
    const fields: Record<string, unknown> = {
      ...props,
      location: { type: 'Point' as const, coordinates: [props.longitude, props.latitude] },
    };
    if (props.geonameId === null) {
      delete fields.geonameId;
    }
    if (!id) {
      const created = await GeoPlaceModel.create(fields);
      return toGeoPlaceEntity(created.toObject() as unknown as GeoPlaceRecord);
    }
    const objectId = parseObjectId(id);
    if (!objectId) {
      throw new Error(`Invalid geo place id: ${id}`);
    }
    const updated = await GeoPlaceModel.findByIdAndUpdate(
      objectId,
      { $set: fields },
      { returnDocument: 'after' },
    ).lean<GeoPlaceRecord | null>();
    if (!updated) {
      throw new Error(`Geo place not found while saving: ${id}`);
    }
    return toGeoPlaceEntity(updated);
  }

  async listPlaceNames(
    placeId: string,
    query: { page: number; limit: number },
  ): Promise<{ items: GeoPlaceNameRecord[]; total: number }> {
    const skip = (query.page - 1) * query.limit;
    const filter = { geoPlaceId: placeId };
    const [rows, total] = await Promise.all([
      GeoPlaceNameModel.find(filter)
        .sort({ isPreferred: -1, languageCode: 1, name: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<GeoPlaceNameRow[]>(),
      GeoPlaceNameModel.countDocuments(filter),
    ]);
    return {
      items: rows.map((row) => ({
        id: row._id.toString(),
        geoPlaceId: row.geoPlaceId,
        alternateNameId: row.alternateNameId ?? null,
        name: row.name,
        normalizedName: row.normalizedName,
        languageCode: row.languageCode ?? '',
        isPreferred: row.isPreferred ?? false,
        isShort: row.isShort ?? false,
        isColloquial: row.isColloquial ?? false,
        isHistoric: row.isHistoric ?? false,
      })),
      total,
    };
  }

  async listPlaceRelations(placeId: string, limit: number): Promise<GeoPlaceRelationRecord[]> {
    const rows = await GeoPlaceRelationModel.find({
      $or: [{ fromPlaceId: placeId }, { toPlaceId: placeId }],
    })
      .limit(limit)
      .lean<GeoPlaceRelationRow[]>();
    return rows.map((row) => ({
      id: row._id.toString(),
      fromPlaceId: row.fromPlaceId,
      toPlaceId: row.toPlaceId,
      relationType: row.relationType,
      source: row.source ?? '',
    }));
  }

  async createRelation(input: {
    fromPlaceId: string;
    toPlaceId: string;
    relationType: string;
    source: string;
  }): Promise<void> {
    await GeoPlaceRelationModel.updateOne(
      {
        fromPlaceId: input.fromPlaceId,
        toPlaceId: input.toPlaceId,
        relationType: input.relationType,
      },
      { $setOnInsert: { source: input.source } },
      { upsert: true },
    );
  }

  async listChildren(query: GeoPlaceChildrenQuery): Promise<{ items: GeoPlace[]; total: number }> {
    const place = await this.findPlaceById(query.placeId);
    if (!place) return { items: [], total: 0 };
    const props = place.toProps();
    const skip = (query.page - 1) * query.limit;
    const featureFilter: QueryFilter<GeoPlaceRecord> = query.featureClass
      ? { featureClass: query.featureClass }
      : {};

    if (props.featureClass === 'A' && props.featureCode === 'ADM1' && props.admin1Code) {
      const filter: QueryFilter<GeoPlaceRecord> = {
        countryCode: props.countryCode,
        admin1Code: props.admin1Code,
        featureClass: query.featureClass ?? 'A',
        featureCode: 'ADM2',
      };
      const [docs, total] = await Promise.all([
        GeoPlaceModel.find(filter)
          .sort({ name: 1, _id: 1 })
          .skip(skip)
          .limit(query.limit)
          .lean<GeoPlaceRecord[]>(),
        GeoPlaceModel.countDocuments(filter),
      ]);
      return { items: docs.map(toGeoPlaceEntity), total };
    }
    if (props.featureClass === 'A' && props.featureCode === 'ADM2' && props.admin2Code) {
      const filter: QueryFilter<GeoPlaceRecord> = {
        countryCode: props.countryCode,
        admin1Code: props.admin1Code,
        admin2Code: props.admin2Code,
        featureClass: query.featureClass ?? 'P',
      };
      const [docs, total] = await Promise.all([
        GeoPlaceModel.find(filter)
          .sort({ population: -1, name: 1, _id: 1 })
          .skip(skip)
          .limit(query.limit)
          .lean<GeoPlaceRecord[]>(),
        GeoPlaceModel.countDocuments(filter),
      ]);
      return { items: docs.map(toGeoPlaceEntity), total };
    }
    const relations = await GeoPlaceRelationModel.find({
      toPlaceId: place.id,
      relationType: 'admin_parent',
    })
      .limit(200)
      .lean<GeoPlaceRelationRow[]>();
    const childIds = toObjectIds(relations.map((row) => row.fromPlaceId));
    if (childIds.length === 0) return { items: [], total: 0 };
    const filter = combineFilters({ _id: { $in: childIds } }, featureFilter);
    const [docs, total] = await Promise.all([
      GeoPlaceModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<GeoPlaceRecord[]>(),
      GeoPlaceModel.countDocuments(filter),
    ]);
    return { items: docs.map(toGeoPlaceEntity), total };
  }

  async findAncestorPlaces(place: GeoPlace): Promise<GeoPlace[]> {
    const props = place.toProps();
    if (props.featureClass === 'A' && props.featureCode === 'ADM1') {
      return [];
    }
    const selfObjectId = parseObjectId(place.id);
    const results: GeoPlace[] = [];
    let admin1: GeoPlace | null = null;
    if (props.admin1Code && props.admin1Code !== '00') {
      admin1 = await GeoPlaceModel.findOne({
        countryCode: props.countryCode,
        featureCode: 'ADM1',
        admin1Code: props.admin1Code,
        ...(selfObjectId ? { _id: { $ne: selfObjectId } } : {}),
      })
        .lean<GeoPlaceRecord | null>()
        .then((doc) => (doc ? toGeoPlaceEntity(doc) : null));
    } else if (props.admin1Name) {
      admin1 = await GeoPlaceModel.findOne({
        countryCode: props.countryCode,
        featureCode: 'ADM1',
        normalizedName: normalizeGeoText(props.admin1Name),
        ...(selfObjectId ? { _id: { $ne: selfObjectId } } : {}),
      })
        .lean<GeoPlaceRecord | null>()
        .then((doc) => (doc ? toGeoPlaceEntity(doc) : null));
    }
    if (admin1) results.push(admin1);

    if (!(props.featureClass === 'A' && props.featureCode === 'ADM2')) {
      let admin2: GeoPlace | null = null;
      if (props.admin2Code) {
        admin2 = await GeoPlaceModel.findOne({
          countryCode: props.countryCode,
          featureCode: 'ADM2',
          admin1Code: props.admin1Code,
          admin2Code: props.admin2Code,
          ...(selfObjectId ? { _id: { $ne: selfObjectId } } : {}),
        })
          .lean<GeoPlaceRecord | null>()
          .then((doc) => (doc ? toGeoPlaceEntity(doc) : null));
      } else if (props.admin2Name) {
        admin2 = await GeoPlaceModel.findOne({
          countryCode: props.countryCode,
          featureCode: 'ADM2',
          ...(props.admin1Code ? { admin1Code: props.admin1Code } : {}),
          normalizedName: normalizeGeoText(props.admin2Name),
          ...(selfObjectId ? { _id: { $ne: selfObjectId } } : {}),
        })
          .lean<GeoPlaceRecord | null>()
          .then((doc) => (doc ? toGeoPlaceEntity(doc) : null));
      }
      if (admin2) results.push(admin2);
    }
    return results;
  }

  async findPlacesByNormalizedName(
    nameKey: string,
    countryCode: string,
    limit: number,
  ): Promise<GeoPlace[]> {
    const docs = await GeoPlaceModel.find({
      countryCode: countryCode.toUpperCase(),
      $or: [{ normalizedName: nameKey }, { normalizedAsciiName: nameKey }],
    })
      .limit(limit)
      .lean<GeoPlaceRecord[]>();
    return docs.map(toGeoPlaceEntity);
  }

  async listCountries(query: {
    q?: string;
    page: number;
    limit: number;
  }): Promise<{ items: Country[]; total: number }> {
    const filter: QueryFilter<CountryRecord> = {};
    if (query.q?.trim()) {
      const q = query.q.trim();
      const escaped = escapeRegexLiteral(q);
      filter.$or = [{ code: q.toUpperCase() }, { name: { $regex: `^${escaped}`, $options: 'i' } }];
    }
    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      CountryModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<CountryRecord[]>(),
      CountryModel.countDocuments(filter),
    ]);
    return { items: docs.map(toCountryEntity), total };
  }

  async findCountryById(id: string): Promise<Country | null> {
    const objectId = parseObjectId(id);
    if (!objectId) return null;
    const doc = await CountryModel.findById(objectId).lean<CountryRecord | null>();
    return doc ? toCountryEntity(doc) : null;
  }

  async findCountryByCode(code: string): Promise<Country | null> {
    const doc = await CountryModel.findOne({
      code: code.trim().toUpperCase(),
    }).lean<CountryRecord | null>();
    return doc ? toCountryEntity(doc) : null;
  }

  async listCountryAdministrativeAreas(query: {
    countryCode: string;
    level: 1 | 2;
    parentAdmin1Code?: string;
    page: number;
    limit: number;
  }): Promise<{ items: GeoPlace[]; total: number }> {
    const filter: QueryFilter<GeoPlaceRecord> = {
      countryCode: query.countryCode.toUpperCase(),
      featureClass: 'A',
      featureCode: query.level === 1 ? 'ADM1' : 'ADM2',
    };
    if (query.level === 2 && query.parentAdmin1Code) {
      filter.admin1Code = query.parentAdmin1Code;
    }
    const skip = (query.page - 1) * query.limit;
    const [docs, total] = await Promise.all([
      GeoPlaceModel.find(filter)
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean<GeoPlaceRecord[]>(),
      GeoPlaceModel.countDocuments(filter),
    ]);
    return { items: docs.map(toGeoPlaceEntity), total };
  }

  async listFeatureClasses(): Promise<GeoFeatureClassRecord[]> {
    const rows = await GeoFeatureClassModel.find().sort({ code: 1 }).lean<GeoFeatureClassRow[]>();
    return rows.map((row) => ({
      id: row._id.toString(),
      code: row.code,
      name: row.name,
      description: row.description ?? '',
    }));
  }

  async listFeatureCodes(featureClass?: string): Promise<GeoFeatureCodeRecord[]> {
    const filter = featureClass ? { classCode: featureClass } : {};
    const rows = await GeoFeatureCodeModel.find(filter)
      .sort({ classCode: 1, code: 1 })
      .lean<GeoFeatureCodeRow[]>();
    return rows.map((row) => ({
      id: row._id.toString(),
      classCode: row.classCode,
      code: row.code,
      fullCode: row.fullCode,
      name: row.name,
      description: row.description ?? '',
    }));
  }

  async getStats(): Promise<GeoStats> {
    const [
      totalPlaces,
      totalImportedPlaces,
      totalInternalPlaces,
      totalCountries,
      totalStates,
      totalCitiesAndVillages,
      totalNaturalFeatures,
      totalFeatureClasses,
      totalFeatureCodes,
      totalAlternateNames,
    ] = await Promise.all([
      GeoPlaceModel.countDocuments({}),
      GeoPlaceModel.countDocuments({ dataSource: 'geonames' }),
      GeoPlaceModel.countDocuments({ dataSource: 'internal' }),
      CountryModel.countDocuments({}),
      GeoPlaceModel.countDocuments({ featureClass: 'A', featureCode: 'ADM1' }),
      GeoPlaceModel.countDocuments({ featureClass: 'P' }),
      GeoPlaceModel.countDocuments({ featureClass: { $in: ['H', 'L', 'T', 'V'] } }),
      GeoFeatureClassModel.countDocuments({}),
      GeoFeatureCodeModel.countDocuments({}),
      GeoPlaceNameModel.countDocuments({}),
    ]);
    return {
      totalPlaces,
      totalImportedPlaces,
      totalInternalPlaces,
      totalCountries,
      totalStates,
      totalCitiesAndVillages,
      totalNaturalFeatures,
      totalFeatureClasses,
      totalFeatureCodes,
      totalAlternateNames,
    };
  }
}
