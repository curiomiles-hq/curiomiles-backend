export interface VerifiedToken {
  subject: string;
}

/**
 * Access-token port. Implemented with jose/HS256 in infrastructure so use
 * cases do not depend on a concrete JWT library.
 */
export interface TokenService {
  readonly expiresIn: string;
  sign(subject: string): Promise<string>;
  verify(token: string): Promise<VerifiedToken>;
}
