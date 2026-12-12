export interface GoogleIdentity {
  subject: string;
  email: string;
  emailVerified: boolean;
  hostedDomain: string | null;
  name: string | null;
}

/**
 * Verifies a Google ID token (credential from Google Identity Services). The
 * adapter validates issuer, audience, signature, and expiry; the application
 * enforces email verification, domain, and provisioning rules.
 */
export interface GoogleIdentityVerifier {
  isConfigured(): boolean;
  verifyIdToken(idToken: string): Promise<GoogleIdentity>;
}
