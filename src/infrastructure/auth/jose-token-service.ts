import { jwtVerify, SignJWT } from 'jose';

import type { TokenService, VerifiedToken } from '../../application/ports/token-service.port.js';

export class JoseTokenService implements TokenService {
  private readonly secret: Uint8Array;

  constructor(
    secret: string,
    public readonly expiresIn: string,
  ) {
    this.secret = new TextEncoder().encode(secret);
  }

  async sign(subject: string): Promise<string> {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(subject)
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secret);
  }

  async verify(token: string): Promise<VerifiedToken> {
    const { payload } = await jwtVerify(token, this.secret, {
      algorithms: ['HS256'],
    });

    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      throw new Error('Token subject is missing.');
    }

    return { subject: payload.sub };
  }
}
