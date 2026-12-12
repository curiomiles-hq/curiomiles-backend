import type { DestinationStatus } from '../../../domain/entities/destination.entity.js';
import type { DestinationRepository } from '../../../domain/repositories/destination.repository.js';
import { Slug } from '../../../domain/value-objects/slug.value-object.js';
import type { DestinationDTO } from '../../dtos/destination.dto.js';
import { ConflictError, NotFoundError } from '../../errors/application.error.js';
import { toDestinationDTO } from '../../mappers/destination.mapper.js';
import type { DestinationReferenceResolver } from '../../services/destination-reference.resolver.js';

export interface UpdateDestinationInput {
  name?: string;
  slug?: string;
  description?: string | null;
  cityId?: string | null;
  countryId?: string;
  regionId?: string;
  subregionId?: string | null;
  lat?: number;
  lng?: number;
  images?: string[];
  tags?: string[];
  status?: DestinationStatus;
}

export class UpdateDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly references: DestinationReferenceResolver,
  ) {}

  async execute(id: string, input: UpdateDestinationInput): Promise<DestinationDTO> {
    const current = await this.destinations.findById(id);
    if (!current) {
      throw new NotFoundError(
        `Destination with id "${id}" was not found.`,
        'DESTINATION_NOT_FOUND',
      );
    }

    const countryId = input.countryId ?? current.countryId;
    const countryChanged = countryId !== current.countryId;
    const cityId = input.cityId !== undefined ? input.cityId : current.cityId;
    const locationChanged = countryChanged || cityId !== current.cityId;

    const references = await this.references.resolve({
      countryId,
      cityId,
      regionId:
        input.regionId !== undefined
          ? input.regionId
          : countryChanged
            ? undefined
            : current.regionId,
      subregionId:
        input.subregionId !== undefined
          ? input.subregionId
          : countryChanged
            ? undefined
            : current.subregionId,
      lat: input.lat ?? (locationChanged ? undefined : current.lat),
      lng: input.lng ?? (locationChanged ? undefined : current.lng),
    });

    let slug = current.slug;
    if (input.slug !== undefined) {
      const candidate = Slug.create(input.slug);
      if (candidate.value !== current.slug) {
        const existing = await this.destinations.findBySlug(candidate.value);
        if (existing && existing.id !== current.id) {
          throw new ConflictError(
            `A destination with slug "${candidate.value}" already exists.`,
            'DESTINATION_SLUG_ALREADY_EXISTS',
          );
        }
      }
      slug = candidate.value;
    }

    const updated = current.update({
      name: input.name,
      slug,
      description: input.description,
      cityId: references.city?.id ?? null,
      countryId: references.country.id,
      regionId: references.region.id,
      subregionId: references.subregion?.id ?? null,
      lat: references.lat,
      lng: references.lng,
      images: input.images,
      tags: input.tags,
      status: input.status,
    });

    await this.destinations.update(updated);

    return toDestinationDTO(updated);
  }
}
