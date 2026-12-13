import type {
  TripCaptain,
  TripContent,
  TripDayComponent,
  TripDayKind,
  TripDepartureMode,
  TripDestination,
  TripFaq,
  TripHeroMedia,
  TripItineraryMode,
  TripLifecycle,
  TripOperatedBy,
  TripReview,
  TripType,
  TripVibeMeter,
  TripVisibility,
} from '../../domain/entities/trip.entity.js';

export interface TripItineraryDayDTO {
  id: string;
  kind: TripDayKind;
  dayNumber: number | null;
  label: string;
  title: string;
  overnightIn: string;
  description: string;
  components: TripDayComponent[];
}

export interface TripDTO {
  productId: string;
  operatedBy: TripOperatedBy;
  title: string;
  slug: string;
  summary: string;
  description: string;
  visibility: TripVisibility;
  lifecycle: TripLifecycle;
  publishVersion: string;
  tripCode: string | null;
  tripType: TripType;
  departureMode: TripDepartureMode;
  destinations: TripDestination[];
  startDestinationId: string | null;
  endDestinationId: string | null;
  startPoint: string;
  endPoint: string;
  itineraryMode: TripItineraryMode;
  durationDays: number;
  itinerary: TripItineraryDayDTO[];
  inclusions: string[];
  exclusions: string[];
  heroMedia: TripHeroMedia;
  vibeMeter: TripVibeMeter;
  reviews: TripReview[];
  tripCaptain: TripCaptain | null;
  faqs: TripFaq[];
  content: TripContent;
  createdAt: string;
  updatedAt: string;
}
