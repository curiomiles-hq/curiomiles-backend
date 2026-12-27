import { z } from 'zod';

export const loginWithGoogleBodySchema = z.object({
  idToken: z.string().trim().min(1).max(10_000),
});
