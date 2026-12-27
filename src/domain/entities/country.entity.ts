export interface CountryProps {
  id: string;
  code: string;
  iso3: string;
  isoNumeric: string;
  name: string;
  capital: string;
  continent: string;
  currencyCode: string;
  currencyName: string;
  phoneCode: string;
  population: number;
  areaSqKm: number;
  languages: string[];
  languageNames: string[];
  neighbours: string[];
  timezones: string[];
  geonameId: number | null;
  sourceFile: string;
}

export class Country {
  private constructor(private readonly props: CountryProps) {}

  static restore(props: CountryProps): Country {
    return new Country({
      ...props,
      languages: [...props.languages],
      languageNames: [...props.languageNames],
      neighbours: [...props.neighbours],
      timezones: [...props.timezones],
    });
  }

  get id(): string {
    return this.props.id;
  }

  get code(): string {
    return this.props.code;
  }

  get name(): string {
    return this.props.name;
  }

  toProps(): CountryProps {
    return {
      ...this.props,
      languages: [...this.props.languages],
      languageNames: [...this.props.languageNames],
      neighbours: [...this.props.neighbours],
      timezones: [...this.props.timezones],
    };
  }
}
