export interface PaginationInput {
  page?: number;
  limit?: number;
}

export interface NormalizedPagination {
  page: number;
  limit: number;
}

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export function normalizePagination(input: PaginationInput = {}): NormalizedPagination {
  const rawPage = Number.isFinite(input.page) ? (input.page as number) : DEFAULT_PAGE;
  const rawLimit = Number.isFinite(input.limit) ? (input.limit as number) : DEFAULT_LIMIT;

  return {
    page: Math.max(1, Math.trunc(rawPage)),
    limit: Math.min(Math.max(1, Math.trunc(rawLimit)), MAX_LIMIT),
  };
}

export function toPageMeta(total: number, page: number, limit: number): PageMeta {
  return {
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export function toPaginated<T>(
  data: T[],
  total: number,
  page: number,
  limit: number,
): Paginated<T> {
  return { data, meta: toPageMeta(total, page, limit) };
}
