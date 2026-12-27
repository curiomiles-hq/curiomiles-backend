import { OAuth2Client } from 'google-auth-library';

import type {
  GoogleIdentity,
  GoogleIdentityVerifier,
} from '../../application/ports/google-identity-verifier.port.js';

export class GoogleAuthLibraryIdentityVerifier implements GoogleIdentityVerifier {
  private readonly client: OAuth2Client;

  constructor(private readonly clientId: string) {
    this.client = new OAuth2Client(clientId);
  }

  isConfigured(): boolean {
    return this.clientId.trim().length > 0;
  }

  async verifyIdToken(idToken: string): Promise<GoogleIdentity> {
    if (!this.isConfigured()) {
      throw new Error('GOOGLE_CLIENT_ID is not configured.');
    }

    const ticket = await this.client.verifyIdToken({
      idToken,
      audience: this.clientId,
    });

    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      throw new Error('Google token payload is incomplete.');
    }

    const hostedDomain = (payload as { hd?: unknown }).hd;

    return {
      subject: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      hostedDomain: typeof hostedDomain === 'string' ? hostedDomain : null,
      name: typeof payload.name === 'string' ? payload.name : null,
    };
  }
}
