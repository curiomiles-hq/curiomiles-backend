import { z } from 'zod';

const identifier = z.string().trim().min(1).max(100);
const search = z.string().trim().min(1).max(100).optional();
const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const destinationFields = {
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(5_000).nullable().optional(),
  cityId: identifier.nullable().optional(),
  countryId: identifier,
  regionId: identifier.optional(),
  subregionId: identifier.nullable().optional(),
  lat: latitude.optional(),
  lng: longitude.optional(),
  images: z.array(z.string().trim().min(1).max(2_048)).max(20).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
};

export const listDestinationsQuerySchema = z.object({
  ...paginationShape,
  country: identifier.optional(),
  region: identifier.optional(),
  subregion: identifier.optional(),
  city: identifier.optional(),
  tag: z.string().trim().min(1).max(40).optional(),
  status: z.enum(['draft', 'published', 'archived']).optional(),
  q: search,
});

export const createDestinationSchema = z
  .object({
    ...destinationFields,
    countryId: identifier,
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'lat and lng must be provided together',
    path: ['lat'],
  });

export const updateDestinationSchema = z
  .object({
    name: destinationFields.name.optional(),
    slug: destinationFields.slug,
    description: destinationFields.description,
    cityId: destinationFields.cityId,
    countryId: identifier.optional(),
    regionId: destinationFields.regionId,
    subregionId: destinationFields.subregionId,
    lat: latitude.optional(),
    lng: longitude.optional(),
    images: destinationFields.images,
    tags: destinationFields.tags,
    status: destinationFields.status,
  })
  .refine((value) => (value.lat === undefined) === (value.lng === undefined), {
    message: 'lat and lng must be provided together',
    path: ['lat'],
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field must be provided.',
  });
