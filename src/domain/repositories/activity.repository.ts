import type { Activity, ActivityCategory } from '../entities/activity.entity.js';

export interface ActivityListQuery {
  page: number;
  limit: number;
  q?: string;
  destination?: string;
  category?: ActivityCategory;
  durationMinutes?: number;
}

export interface ActivityFacets {
  destinations: string[];
}

export interface ActivityListPage {
  items: Activity[];
  total: number;
  facets: ActivityFacets;
}

export interface ActivityRepository {
  list(query: ActivityListQuery): Promise<ActivityListPage>;
  findById(id: string): Promise<Activity | null>;
  save(activity: Activity): Promise<Activity>;
}
