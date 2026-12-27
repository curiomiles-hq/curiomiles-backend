import type { Express } from 'express';
import supertest from 'supertest';

import { JoseTokenService } from '../../src/infrastructure/auth/jose-token-service.js';
import type { Env } from '../../src/infrastructure/config/env.js';

export async function createTestAccessToken(env: Env, subject = 'test-user'): Promise<string> {
  const tokens = new JoseTokenService(env.JWT_SECRET, env.JWT_EXPIRES_IN);
  return tokens.sign(subject);
}

type HttpMethod = 'get' | 'post' | 'patch' | 'put' | 'delete';

export function authedRequest(getToken: () => string | undefined) {
  return (app: Express) => {
    const send = (method: HttpMethod, url: string) => {
      const agent = supertest(app);
      let test;
      if (method === 'get') test = agent.get(url);
      else if (method === 'post') test = agent.post(url);
      else if (method === 'patch') test = agent.patch(url);
      else if (method === 'put') test = agent.put(url);
      else test = agent.delete(url);

      const token = getToken();
      return token ? test.set('Authorization', `Bearer ${token}`) : test;
    };

    return {
      get: (url: string) => send('get', url),
      post: (url: string) => send('post', url),
      patch: (url: string) => send('patch', url),
      put: (url: string) => send('put', url),
      delete: (url: string) => send('delete', url),
    };
  };
}
