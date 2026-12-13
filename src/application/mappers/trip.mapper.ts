import type { Trip } from '../../domain/entities/trip.entity.js';
import { tripDayLabel } from '../../domain/entities/trip.entity.js';
import type { TripDTO } from '../dtos/trip.dto.js';

export function toTripDTO(trip: Trip): TripDTO {
  return {
    productId: trip.id,
    operatedBy: trip.operatedBy,
    title: trip.title,
    slug: trip.slug,
    summary: trip.summary,
    description: trip.description,
    visibility: trip.visibility,
    lifecycle: trip.lifecycle,
    publishVersion: trip.publishVersion,
    tripCode: trip.tripCode,
    tripType: trip.tripType,
    departureMode: trip.departureMode,
    destinations: trip.destinations.map((destination) => ({ ...destination })),
    startDestinationId: trip.startDestinationId,
    endDestinationId: trip.endDestinationId,
    startPoint: trip.startPoint,
    endPoint: trip.endPoint,
    itineraryMode: trip.itineraryMode,
    durationDays: trip.durationDays,
    itinerary: trip.itinerary.map((day) => ({
      ...day,
      label: tripDayLabel(day),
    })),
    inclusions: trip.inclusions,
    exclusions: trip.exclusions,
    heroMedia: trip.heroMedia,
    vibeMeter: trip.vibeMeter,
    reviews: trip.reviews,
    tripCaptain: trip.tripCaptain,
    faqs: trip.faqs,
    content: trip.content,
    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
  };
}
