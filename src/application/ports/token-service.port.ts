export interface VerifiedToken {
  subject: string;
}

export interface TokenService {
  readonly expiresIn: string;
  sign(subject: string): Promise<string>;
  verify(token: string): Promise<VerifiedToken>;
}
