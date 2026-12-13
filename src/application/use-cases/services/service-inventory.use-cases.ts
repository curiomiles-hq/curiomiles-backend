import {
  ServiceInventory,
  type ActivityCategory,
  type CreateServiceInventoryInput,
  type ServiceDestination,
  type ServiceInventoryType,
  type StayPropertyType,
  type UpdateServiceInventoryInput,
  type VehicleType,
} from '../../../domain/entities/service-inventory.entity.js';
import type {
  ServiceInventoryDestinationOption,
  ServiceInventoryMediaFilter,
} from '../../../domain/repositories/service-inventory.repository.js';
import type { CityRepository } from '../../../domain/repositories/city.repository.js';
import type { CountryRepository } from '../../../domain/repositories/country.repository.js';
import type { RegionRepository } from '../../../domain/repositories/region.repository.js';
import type { ServiceInventoryRepository } from '../../../domain/repositories/service-inventory.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { ServiceInventoryDTO } from '../../dtos/service-inventory.dto.js';
import { NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toServiceInventoryDTO } from '../../mappers/service-inventory.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface ServiceDestinationInput {
  cityId: string;
}

export type CreateServiceInventoryUseCaseInput = Omit<
  CreateServiceInventoryInput,
  'id' | 'now' | 'destination'
> & {
  destination: ServiceDestinationInput;
};

export type UpdateServiceInventoryUseCaseInput = Omit<
  UpdateServiceInventoryInput,
  'now' | 'destination'
> & {
  destination?: ServiceDestinationInput;
};

export class CreateServiceInventoryUseCase {
  constructor(
    private readonly services: ServiceInventoryRepository,
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly regions: RegionRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateServiceInventoryUseCaseInput): Promise<ServiceInventoryDTO> {
    const service = ServiceInventory.create({
      ...input,
      id: this.idGenerator.generate(),
      destination: await resolveDestination(
        input.destination,
        this.cities,
        this.countries,
        this.regions,
      ),
    });

    await this.services.save(service);
    return toServiceInventoryDTO(service);
  }
}

export class UpdateServiceInventoryUseCase {
  constructor(
    private readonly services: ServiceInventoryRepository,
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly regions: RegionRepository,
  ) {}

  async execute(
    id: string,
    input: UpdateServiceInventoryUseCaseInput,
  ): Promise<ServiceInventoryDTO> {
    const service = await this.services.findById(id);
    if (!service) {
      throw new NotFoundError(
        `Service inventory item with id "${id}" was not found.`,
        'SERVICE_NOT_FOUND',
      );
    }

    const destination =
      input.destination !== undefined
        ? await resolveDestination(input.destination, this.cities, this.countries, this.regions)
        : undefined;
    const updated = service.updateDetails({ ...input, destination, now: new Date() });

    await this.services.update(updated);
    return toServiceInventoryDTO(updated);
  }
}

export class GetServiceInventoryUseCase {
  constructor(private readonly services: ServiceInventoryRepository) {}

  async execute(id: string): Promise<ServiceInventoryDTO> {
    const service = await this.services.findById(id);
    if (!service) {
      throw new NotFoundError(
        `Service inventory item with id "${id}" was not found.`,
        'SERVICE_NOT_FOUND',
      );
    }
    return toServiceInventoryDTO(service);
  }
}

export interface ListServiceInventoryInput {
  search?: string;
  type?: ServiceInventoryType;
  status?: ServiceInventoryDTO['status'];
  destinationId?: string;
  propertyType?: StayPropertyType;
  vehicleType?: VehicleType;
  activityCategory?: ActivityCategory;
  media?: ServiceInventoryMediaFilter;
  page?: number;
  limit?: number;
}

export class ListServiceInventoryUseCase {
  constructor(private readonly services: ServiceInventoryRepository) {}

  async execute(input: ListServiceInventoryInput = {}): Promise<Paginated<ServiceInventoryDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.services.list({
      search: input.search,
      type: input.type,
      status: input.status,
      destinationId: input.destinationId,
      propertyType: input.propertyType,
      vehicleType: input.vehicleType,
      activityCategory: input.activityCategory,
      media: input.media,
      page,
      limit,
    });

    return toPaginated(items.map(toServiceInventoryDTO), total, page, limit);
  }
}

export class ListServiceInventoryDestinationsUseCase {
  constructor(private readonly services: ServiceInventoryRepository) {}

  async execute(): Promise<ServiceInventoryDestinationOption[]> {
    return this.services.listDestinations();
  }
}

async function resolveDestination(
  destination: ServiceDestinationInput,
  cities: CityRepository,
  countries: CountryRepository,
  regions: RegionRepository,
): Promise<ServiceDestination> {
  const city = await cities.findById(destination.cityId);
  if (!city) {
    throw new ValidationError(
      `Destination city "${destination.cityId}" was not found in the destination catalogue.`,
      'SERVICE_DESTINATION_NOT_FOUND',
    );
  }

  const [country, region] = await Promise.all([
    countries.findById(city.country),
    regions.findById(city.region),
  ]);

  return {
    cityId: city.id,
    name: city.name,
    countryId: city.country,
    countryName: country?.name ?? city.country,
    regionId: city.region,
    regionName: region?.name ?? city.region,
  };
}
