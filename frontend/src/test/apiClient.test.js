import { beforeEach, describe, expect, it } from 'vitest';
import { apiClient, getAccessToken, setAccessToken } from '../api/client';

describe('Axios single-flight token refresh interceptor', () => {
  beforeEach(() => {
    setAccessToken(null);
  });

  it('refreshes once for concurrent 401 TOKEN_EXPIRED requests and retries both', async () => {
    let refreshCalls = 0;
    let protectedCalls = 0;

    setAccessToken('expired-jwt');
    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 15));
        return {
          data: { access_token: 'fresh-jwt', expires_in_seconds: 900 },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      protectedCalls += 1;
      const auth = config.headers?.Authorization || '';
      if (auth === 'Bearer fresh-jwt') {
        return {
          data: { ok: true, url: config.url },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        };
      }

      return Promise.reject({
        config,
        response: {
          status: 401,
          data: { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } },
        },
      });
    };

    const [a, b] = await Promise.all([apiClient.get('/resumes'), apiClient.get('/job-descriptions')]);
    expect(a.data.ok).toBe(true);
    expect(b.data.ok).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(protectedCalls).toBe(4); // 2 initial 401s + 2 successful retries
    expect(getAccessToken()).toBe('fresh-jwt');
  });
});
