import type {
  City,
  Country,
  Currency,
  DataSource,
  Region,
} from '../../../../domain/models/reference-data.js';
import type {
  CityDocument,
  CountryDocument,
  CurrencyDocument,
  RegionDocument,
} from '../models/reference.models.js';

export function toRegion(region: RegionDocument, source: DataSource): Region {
  return {
    id: region._id,
    name: region.name,
    type: region.type,
    parent: region.parent,
    lat: region.lat,
    lng: region.lng,
    countryCount: region.countryCount,
    source,
  };
}

export function toCountry(country: CountryDocument): Country {
  return {
    id: country._id,
    name: country.name,
    lat: country.lat,
    lng: country.lng,
    region: country.region,
    subregion: country.subregion,
    currencies: [...country.currencies],
  };
}

export function toCurrency(currency: CurrencyDocument, source: DataSource): Currency {
  return {
    id: currency._id,
    name: currency.name,
    native: currency.native,
    symbol: currency.symbol,
    symbolNative: currency.symbolNative,
    numeric: currency.numeric,
    decimals: currency.decimals,
    source,
  };
}

export function toCity(city: CityDocument, source: DataSource): City {
  return {
    id: city._id,
    name: city.name,
    lat: city.lat,
    lng: city.lng,
    country: city.country,
    region: city.region,
    subregion: city.subregion,
    admin1: city.admin1,
    admin2: city.admin2,
    source,
  };
}
