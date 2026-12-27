import type {
  Destination,
  DestinationPublicationStatus,
  DestinationStatus,
  DestinationVerificationStatus,
} from '../entities/destination.entity.js';

export interface DestinationListQuery {
  page: number;
  limit: number;
  q?: string;
  categoryId?: string;
  subcategoryId?: string;
  countryCode?: string;
  status?: DestinationStatus;
  verificationStatus?: DestinationVerificationStatus;
  publicationStatus?: DestinationPublicationStatus;
  createdBy?: string;
}

export interface DestinationRepository {
  list(query: DestinationListQuery): Promise<{ items: Destination[]; total: number }>;
  findById(id: string): Promise<Destination | null>;
  save(destination: Destination): Promise<Destination>;
  findDuplicates(nameKey: string, countryCode: string, excludeId?: string): Promise<Destination[]>;
  findGeoPlaceIdsByDestinationCategory(categoryId: string): Promise<string[]>;
  countAll(): Promise<number>;
  countByStatus(status: DestinationStatus): Promise<number>;
}
