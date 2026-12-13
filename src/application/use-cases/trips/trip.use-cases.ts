import {
  Trip,
  type CreateTripInput,
  type TripDayKind,
  type TripDestination,
  type TripFaq,
  type TripItineraryDay,
  type TripReview,
  type UpdateTripInput,
} from '../../../domain/entities/trip.entity.js';
import type { CityRepository } from '../../../domain/repositories/city.repository.js';
import type { CountryRepository } from '../../../domain/repositories/country.repository.js';
import type { RegionRepository } from '../../../domain/repositories/region.repository.js';
import type { TripRepository } from '../../../domain/repositories/trip.repository.js';
import type { IdGenerator } from '../../ports/id-generator.port.js';
import type { TripDTO } from '../../dtos/trip.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toTripDTO } from '../../mappers/trip.mapper.js';
import { normalizePagination, toPaginated, type Paginated } from '../../utils/pagination.js';

export interface TripDestinationInput {
  cityId: string;
  isPrimary?: boolean;
}

export interface TripItineraryDayInput {
  id?: string;
  kind: TripDayKind;
  dayNumber?: number | null;
  title?: string;
  overnightIn?: string;
  description?: string;
}

export type TripReviewInput = Omit<TripReview, 'id'> & { id?: string };
export type TripFaqInput = Omit<TripFaq, 'id'> & { id?: string };

export type CreateTripUseCaseInput = Omit<
  CreateTripInput,
  'id' | 'now' | 'destinations' | 'itinerary' | 'reviews' | 'faqs'
> & {
  destinations?: TripDestinationInput[];
  itinerary?: TripItineraryDayInput[];
  reviews?: TripReviewInput[];
  faqs?: TripFaqInput[];
};

export type UpdateTripUseCaseInput = Omit<
  UpdateTripInput,
  'now' | 'destinations' | 'itinerary' | 'reviews' | 'faqs'
> & {
  destinations?: TripDestinationInput[];
  itinerary?: TripItineraryDayInput[];
  reviews?: TripReviewInput[];
  faqs?: TripFaqInput[];
};

export class CreateTripUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly regions: RegionRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(input: CreateTripUseCaseInput): Promise<TripDTO> {
    await this.assertUniqueSlugCode(input.slug, input.tripCode);

    const trip = Trip.create({
      ...input,
      id: this.idGenerator.generate(),
      destinations: await resolveDestinations(
        input.destinations,
        this.cities,
        this.countries,
        this.regions,
      ),
      itinerary: this.resolveDayIds(input.itinerary),
      reviews: this.resolveReviewIds(input.reviews),
      faqs: this.resolveFaqIds(input.faqs),
    });

    await this.trips.save(trip);
    return toTripDTO(trip);
  }

  private async assertUniqueSlugCode(
    slug: string,
    tripCode: string | null | undefined,
  ): Promise<void> {
    if (await this.trips.slugExists(slug.trim().toLowerCase())) {
      throw new ConflictError(
        `A trip with slug "${slug}" already exists.`,
        'TRIP_SLUG_ALREADY_EXISTS',
      );
    }
    if (tripCode && (await this.trips.tripCodeExists(tripCode.trim()))) {
      throw new ConflictError(
        `A trip with code "${tripCode}" already exists.`,
        'TRIP_CODE_ALREADY_EXISTS',
      );
    }
  }

  private resolveDayIds(days: TripItineraryDayInput[] | undefined): TripItineraryDay[] | undefined {
    return days?.map((day) => ({
      ...day,
      id: day.id?.trim() || this.idGenerator.generate(),
      dayNumber: day.dayNumber ?? null,
      title: day.title ?? '',
      overnightIn: day.overnightIn ?? '',
      description: day.description ?? '',
    }));
  }

  private resolveReviewIds(reviews: TripReviewInput[] | undefined): TripReview[] | undefined {
    return reviews?.map((review) => ({
      ...review,
      id: review.id?.trim() || this.idGenerator.generate(),
      title: review.title ?? '',
    }));
  }

  private resolveFaqIds(faqs: TripFaqInput[] | undefined): TripFaq[] | undefined {
    return faqs?.map((faq) => ({
      ...faq,
      id: faq.id?.trim() || this.idGenerator.generate(),
    }));
  }
}

export class UpdateTripUseCase {
  constructor(
    private readonly trips: TripRepository,
    private readonly cities: CityRepository,
    private readonly countries: CountryRepository,
    private readonly regions: RegionRepository,
    private readonly idGenerator: IdGenerator,
  ) {}

  async execute(id: string, input: UpdateTripUseCaseInput): Promise<TripDTO> {
    const trip = await this.trips.findById(id);
    if (!trip) {
      throw new NotFoundError(`Trip with id "${id}" was not found.`, 'TRIP_NOT_FOUND');
    }

    if (input.slug !== undefined && input.slug !== trip.slug) {
      if (await this.trips.slugExists(input.slug.trim().toLowerCase(), id)) {
        throw new ConflictError(
          `A trip with slug "${input.slug}" already exists.`,
          'TRIP_SLUG_ALREADY_EXISTS',
        );
      }
    }

    const nextTripCode =
      input.tripCode !== undefined ? input.tripCode?.trim() || null : trip.tripCode;
    if (nextTripCode && nextTripCode !== trip.tripCode) {
      if (await this.trips.tripCodeExists(nextTripCode, id)) {
        throw new ConflictError(
          `A trip with code "${nextTripCode}" already exists.`,
          'TRIP_CODE_ALREADY_EXISTS',
        );
      }
    }

    const destinations =
      input.destinations !== undefined
        ? await resolveDestinations(input.destinations, this.cities, this.countries, this.regions)
        : undefined;
    const itinerary =
      input.itinerary !== undefined
        ? input.itinerary.map((day) => ({
            ...day,
            id: day.id?.trim() || this.idGenerator.generate(),
            dayNumber: day.dayNumber ?? null,
            title: day.title ?? '',
            overnightIn: day.overnightIn ?? '',
            description: day.description ?? '',
          }))
        : undefined;
    const reviews =
      input.reviews !== undefined
        ? input.reviews.map((review) => ({
            ...review,
            id: review.id?.trim() || this.idGenerator.generate(),
            title: review.title ?? '',
          }))
        : undefined;
    const faqs =
      input.faqs !== undefined
        ? input.faqs.map((faq) => ({
            ...faq,
            id: faq.id?.trim() || this.idGenerator.generate(),
          }))
        : undefined;

    const updated = trip.updateDetails({
      ...input,
      destinations,
      itinerary,
      reviews,
      faqs,
      now: new Date(),
    });

    await this.trips.update(updated);
    return toTripDTO(updated);
  }
}

export class GetTripUseCase {
  constructor(private readonly trips: TripRepository) {}

  async execute(id: string): Promise<TripDTO> {
    const trip = await this.trips.findById(id);
    if (!trip) {
      throw new NotFoundError(`Trip with id "${id}" was not found.`, 'TRIP_NOT_FOUND');
    }
    return toTripDTO(trip);
  }
}

export interface ListTripsInput {
  search?: string;
  lifecycle?: TripDTO['lifecycle'];
  visibility?: TripDTO['visibility'];
  page?: number;
  limit?: number;
}

export class ListTripsUseCase {
  constructor(private readonly trips: TripRepository) {}

  async execute(input: ListTripsInput = {}): Promise<Paginated<TripDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.trips.list({
      search: input.search,
      lifecycle: input.lifecycle,
      visibility: input.visibility,
      page,
      limit,
    });

    return toPaginated(items.map(toTripDTO), total, page, limit);
  }
}

async function resolveDestinations(
  destinations: TripDestinationInput[] | undefined,
  cities: CityRepository,
  countries: CountryRepository,
  regions: RegionRepository,
): Promise<TripDestination[] | undefined> {
  if (destinations === undefined) {
    return undefined;
  }

  return Promise.all(
    destinations.map(async (destination) => {
      const city = await cities.findById(destination.cityId);
      if (!city) {
        throw new ValidationError(
          `Destination city "${destination.cityId}" was not found in the destination catalogue.`,
          'TRIP_DESTINATION_NOT_FOUND',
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
        isPrimary: Boolean(destination.isPrimary),
      };
    }),
  );
}
