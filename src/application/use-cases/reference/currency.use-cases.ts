import type { Currency } from '../../../domain/models/reference-data.js';
import type { CurrencyRepository } from '../../../domain/repositories/currency.repository.js';
import type { CurrencyDTO, PaginatedResponse } from '../../dtos/reference.dto.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/application.error.js';
import { toCurrencyDTO } from '../../mappers/reference.mapper.js';
import { normalizePagination, toPaginated } from '../../utils/pagination.js';

export interface ListCurrenciesInput {
  search?: string;
  page?: number;
  limit?: number;
}

export class ListCurrenciesUseCase {
  constructor(private readonly currencies: CurrencyRepository) {}

  async execute(input: ListCurrenciesInput = {}): Promise<PaginatedResponse<CurrencyDTO>> {
    const { page, limit } = normalizePagination(input);
    const { items, total } = await this.currencies.list({
      search: input.search,
      page,
      limit,
    });

    return toPaginated(items.map(toCurrencyDTO), total, page, limit);
  }
}

export class GetCurrencyUseCase {
  constructor(private readonly currencies: CurrencyRepository) {}

  async execute(id: string): Promise<CurrencyDTO> {
    const currency = await this.currencies.findById(id.toUpperCase());
    if (!currency) {
      throw new NotFoundError(`Currency with id "${id}" was not found.`, 'CURRENCY_NOT_FOUND');
    }

    return toCurrencyDTO(currency);
  }
}

export interface CreateCurrencyInput {
  code: string;
  name: string;
  native?: string;
  symbol?: string;
  symbolNative?: string;
  numeric?: string;
  decimals?: number;
}

export class CreateCurrencyUseCase {
  constructor(private readonly currencies: CurrencyRepository) {}

  async execute(input: CreateCurrencyInput): Promise<CurrencyDTO> {
    const code = input.code.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) {
      throw new ValidationError(
        'Currency code must be exactly three letters.',
        'INVALID_CURRENCY_CODE',
      );
    }

    const name = input.name.trim();
    if (name.length < 1 || name.length > 100) {
      throw new ValidationError(
        'Currency name must be between 1 and 100 characters.',
        'INVALID_CURRENCY_NAME',
      );
    }

    if (await this.currencies.exists(code)) {
      throw new ConflictError(
        `Currency with code "${code}" already exists.`,
        'CURRENCY_ALREADY_EXISTS',
      );
    }

    const numeric = input.numeric?.trim();
    if (numeric !== undefined && !/^\d{3}$/.test(numeric)) {
      throw new ValidationError(
        'Currency numeric code must be three digits.',
        'INVALID_CURRENCY_NUMERIC',
      );
    }

    if (
      input.decimals !== undefined &&
      (!Number.isInteger(input.decimals) || input.decimals < 0 || input.decimals > 4)
    ) {
      throw new ValidationError(
        'Currency decimals must be an integer between 0 and 4.',
        'INVALID_CURRENCY_DECIMALS',
      );
    }

    const symbol = input.symbol?.trim() || code;
    const currency: Currency = {
      id: code,
      name,
      native: input.native?.trim() || name,
      symbol,
      symbolNative: input.symbolNative?.trim() || symbol,
      numeric: numeric ?? null,
      decimals: input.decimals ?? 2,
      source: 'custom',
    };

    await this.currencies.create(currency);

    return toCurrencyDTO(currency);
  }
}
