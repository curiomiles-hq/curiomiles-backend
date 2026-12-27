export interface DestinationReference {
  id: string;
  name: string;
}

export interface DestinationReferencePort {
  findByIds(ids: string[]): Promise<DestinationReference[]>;
}
