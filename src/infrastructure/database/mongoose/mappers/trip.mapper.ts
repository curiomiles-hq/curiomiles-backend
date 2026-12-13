import {
  Trip,
  type TripDayComponent,
  type TripMeal,
  type TripProps,
} from '../../../../domain/entities/trip.entity.js';
import type { TripDocument } from '../models/trip.models.js';

function toDomainDayComponent(component: TripDayComponent): TripDayComponent {
  if (component.type === 'stay' || component.type === 'activity') {
    return {
      id: component.id,
      type: component.type,
      serviceId: component.serviceId,
      name: component.name,
    };
  }
  if (component.type === 'transfer') {
    return {
      id: component.id,
      type: 'transfer',
      fromDestinationId: component.fromDestinationId,
      toDestinationId: component.toDestinationId,
      travelTimeMinutes: component.travelTimeMinutes,
      mode: component.mode,
    };
  }
  const legacyMeal = (component as unknown as { meal?: TripMeal }).meal;
  return {
    id: component.id,
    type: 'meal',
    meals: component.meals?.length ? [...component.meals] : legacyMeal ? [legacyMeal] : [],
    title: component.title,
  };
}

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
      components: (day.components ?? []).map(toDomainDayComponent),
    })),
    inclusions: [...document.inclusions],
    exclusions: [...document.exclusions],
    heroMedia: {
      desktopImageUrl: document.heroMedia?.desktopImageUrl ?? '',
      desktopImageAlt: document.heroMedia?.desktopImageAlt ?? '',
      mobileImageUrl: document.heroMedia?.mobileImageUrl ?? '',
      mobileImageAlt: document.heroMedia?.mobileImageAlt ?? '',
    },
    vibeMeter: {
      rating: document.vibeMeter?.rating ?? 0,
      description: document.vibeMeter?.description ?? '',
      fomo: {
        womenTravellersInterested: document.vibeMeter?.fomo?.womenTravellersInterested ?? false,
        seatsLeft: document.vibeMeter?.fomo?.seatsLeft ?? null,
        peopleInterested: document.vibeMeter?.fomo?.peopleInterested ?? null,
        almostBooked: document.vibeMeter?.fomo?.almostBooked ?? false,
      },
    },
    reviews: (document.reviews ?? []).map((review) => ({
      id: review.id,
      reviewerName: review.reviewerName,
      rating: review.rating,
      title: review.title,
      comment: review.comment,
    })),
    tripCaptain: document.tripCaptain
      ? {
          name: document.tripCaptain.name,
          phone: document.tripCaptain.phone,
          email: document.tripCaptain.email,
        }
      : null,
    faqs: (document.faqs ?? []).map((faq) => ({
      id: faq.id,
      question: faq.question,
      answer: faq.answer,
    })),
    content: {
      time: document.content?.time ?? null,
      version: document.content?.version ?? '',
      blocks: (document.content?.blocks ?? []).map((block) => ({
        id: block.id,
        type: block.type,
        data: block.data ?? {},
      })),
    },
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
    heroMedia: props.heroMedia,
    vibeMeter: props.vibeMeter,
    reviews: props.reviews,
    tripCaptain: props.tripCaptain,
    faqs: props.faqs,
    content: props.content,
    createdAt: props.createdAt,
    updatedAt: props.updatedAt,
  };
}
