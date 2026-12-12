import { Trip, type TripProps } from '../../../../domain/entities/trip.entity.js';
import type { TripDocument } from '../models/trip.models.js';

export function toDomainTrip(document: TripDocument): Trip {
  const props: TripProps = {
    id: document._id,
    operatedBy: document.operatedBy,
    title: document.title,
    slug: document.slug,
    summary: document.summary,
    description: document.description,
    visibility: document.visibility,
    lifecycle: document.lifecycle,
    publishVersion: document.publishVersion,
    tripCode: document.tripCode,
    tripType: document.tripType,
    departureMode: document.departureMode,
    destinations: document.destinations.map((destination) => ({
      cityId: destination.cityId,
      name: destination.name,
      countryId: destination.countryId,
      countryName: destination.countryName,
      regionId: destination.regionId,
      regionName: destination.regionName,
      isPrimary: destination.isPrimary,
    })),
    startDestinationId: document.startDestinationId,
    endDestinationId: document.endDestinationId,
    startPoint: document.startPoint,
    endPoint: document.endPoint,
    itineraryMode: document.itineraryMode,
    durationDays: document.durationDays,
    itinerary: document.itinerary.map((day) => ({
      id: day.id,
      kind: day.kind,
      dayNumber: day.dayNumber,
      title: day.title,
      overnightIn: day.overnightIn,
      description: day.description,
    })),
    inclusions: [...document.inclusions],
    exclusions: [...document.exclusions],
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };

  return Trip.rehydrate(props);
}

export function toPersistenceTrip(trip: Trip): TripDocument {
  const props = trip.toProps();
  return {
    _id: props.id,
    operatedBy: props.operatedBy,
    title: props.title,
    slug: props.slug,
    summary: props.summary,
    description: props.description,
    visibility: props.visibility,
    lifecycle: props.lifecycle,
    publishVersion: props.publishVersion,
    tripCode: props.tripCode,
    tripType: props.tripType,
    departureMode: props.departureMode,
    destinations: props.destinations,
    startDestinationId: props.startDestinationId,
    endDestinationId: props.endDestinationId,
    startPoint: props.startPoint,
    endPoint: props.endPoint,
    itineraryMode: props.itineraryMode,
    durationDays: props.durationDays,
    itinerary: props.itinerary,
    inclusions: props.inclusions,
    exclusions: props.exclusions,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
