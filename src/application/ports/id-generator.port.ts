/** Application port for generating entity identifiers. */
export interface IdGenerator {
  generate(): string;
}
