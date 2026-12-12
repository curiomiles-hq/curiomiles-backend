import {
  Destination,
  type DestinationStatus,
} from '../../../domain/entities/destination.entity.js';
import type { DestinationRepository } from '../../../domain/repositories/destination.repository.js';
import { Slug } from '../../../domain/value-objects/slug.value-object.js';
import type { DestinationDTO } from '../../dtos/destination.dto.js';
import { ConflictError } from '../../errors/application.error.js';
import { toDestinationDTO } from '../../mappers/destination.mapper.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { DestinationReferenceResolver } from '../../services/destination-reference.resolver.js';

export interface CreateDestinationInput {
  name: string;
  slug?: string;
  description?: string | null;
  cityId?: string | null;
  countryId: string;
  regionId?: string;
  subregionId?: string | null;
  lat?: number;
  lng?: number;
  images?: string[];
  tags?: string[];
  status?: DestinationStatus;
}

export class CreateDestinationUseCase {
  constructor(
    private readonly destinations: DestinationRepository,
    private readonly references: DestinationReferenceResolver,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateDestinationInput): Promise<DestinationDTO> {
    const references = await this.references.resolve({
      countryId: input.countryId,
      cityId: input.cityId,
      regionId: input.regionId,
      subregionId: input.subregionId,
      lat: input.lat,
      lng: input.lng,
    });

    const slug = Slug.create(input.slug ?? input.name);
    const existing = await this.destinations.findBySlug(slug.value);
    if (existing) {
      throw new ConflictError(
        `A destination with slug "${slug.value}" already exists.`,
        'DESTINATION_SLUG_ALREADY_EXISTS',
      );
    }

    const destination = Destination.create({
      id: this.idGenerator.generate(),
      name: input.name,
      slug: slug.value,
      description: input.description ?? null,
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

    await this.destinations.save(destination);

    return toDestinationDTO(destination);
  }
}
