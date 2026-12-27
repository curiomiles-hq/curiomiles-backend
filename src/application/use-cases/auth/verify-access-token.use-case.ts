import { AuthenticationError } from '../../errors/application.error.js';
import type { TokenService } from '../../ports/token-service.port.js';

export class VerifyAccessTokenUseCase {
  constructor(private readonly tokens: TokenService) {}

  async execute(token: string): Promise<{ userId: string }> {
    try {
      const verified = await this.tokens.verify(token);
      return { userId: verified.subject };
    } catch {
      throw new AuthenticationError('Invalid or expired access token.', 'INVALID_TOKEN');
    }
  }
}
