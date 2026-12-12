export interface PageRequest {
  page: number;
  limit: number;
}

export interface PageResult<T> {
  items: T[];
  total: number;
}
