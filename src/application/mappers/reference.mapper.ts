import type {
  City,
  CityWithDistance,
  Country,
  Currency,
  Region,
} from '../../domain/models/reference-data.js';
import type {
  CityDTO,
  CityDetailDTO,
  CountryDTO,
  CurrencyDTO,
  NearbyCityDTO,
  RegionDTO,
} from '../dtos/reference.dto.js';

export function toRegionDTO(region: Region): RegionDTO {
  return {
    id: region.id,
    name: region.name,
    type: region.type,
    parent: region.parent,
    lat: region.lat,
    lng: region.lng,
    countryCount: region.countryCount,
    source: region.source,
  };
}

export function toCountryDTO(country: Country): CountryDTO {
  return {
    id: country.id,
    name: country.name,
    lat: country.lat,
    lng: country.lng,
    region: country.region,
    subregion: country.subregion,
    currencies: [...country.currencies],
    source: 'reference',
  };
}

export function toCurrencyDTO(currency: Currency): CurrencyDTO {
  return {
    id: currency.id,
    name: currency.name,
    native: currency.native,
    symbol: currency.symbol,
    symbolNative: currency.symbolNative,
    numeric: currency.numeric,
    decimals: currency.decimals,
    source: currency.source,
  };
}

export function toCityDTO(city: City): CityDTO {
  return {
    id: city.id,
    name: city.name,
    lat: city.lat,
    lng: city.lng,
    country: city.country,
    region: city.region,
    subregion: city.subregion,
    admin1: city.admin1,
    admin2: city.admin2,
    source: city.source,
  };
}

export function toNearbyCityDTO(city: CityWithDistance): NearbyCityDTO {
  return {
    ...toCityDTO(city),
    distanceKm: city.distanceKm,
  };
}

export function toCityDetailDTO(
  city: City,
  country: Country,
  region: Region,
  currencies: Currency[],
): CityDetailDTO {
  return {
    id: city.id,
    name: city.name,
    lat: city.lat,
    lng: city.lng,
    subregion: city.subregion,
    admin1: city.admin1,
    admin2: city.admin2,
    source: city.source,
    country: toCountryDTO(country),
    region: toRegionDTO(region),
    currencies: currencies.map(toCurrencyDTO),
  };
}
