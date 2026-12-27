import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  getAccessToken,
  normalizeApiError,
  setAccessToken,
  setOnSessionExpired,
} from '../api/client';
import { slugifySkill } from '../utils/slug';

describe('Axios single-flight token refresh interceptor & helpers', () => {
  beforeEach(() => {
    setAccessToken(null);
    setOnSessionExpired(null);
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

  it('clears in-memory token and invokes onSessionExpired when refresh fails', async () => {
    const expiredCb = vi.fn();
    setOnSessionExpired(expiredCb);
    setAccessToken('stale-jwt');

    apiClient.defaults.adapter = async (config) => {
      if (config.url === '/auth/refresh') {
        return Promise.reject({
          config,
          response: { status: 401, data: { error: { code: 'REFRESH_REVOKED', message: 'Revoked' } } },
        });
      }
      return Promise.reject({
        config,
        response: { status: 401, data: { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } } },
      });
    };

    await expect(apiClient.get('/resumes')).rejects.toBeTruthy();
    expect(getAccessToken()).toBeNull();
    expect(expiredCb).toHaveBeenCalledTimes(1);
  });

  it('normalizes API envelopes, timeouts, network errors, and generic HTTP errors', () => {
    expect(
      normalizeApiError({
        response: { data: { error: { code: 'CONFLICT', message: 'Duplicate', request_id: 'r1' } } },
      })
    ).toEqual({ code: 'CONFLICT', message: 'Duplicate', request_id: 'r1' });

    expect(normalizeApiError({ code: 'ECONNABORTED' }).code).toBe('TIMEOUT');
    expect(normalizeApiError({ message: 'Offline' }).code).toBe('NETWORK_ERROR');
    expect(normalizeApiError({ response: { status: 500 }, message: 'Oops' })).toEqual({
      code: 'HTTP_ERROR',
      message: 'Oops',
      details: [],
    });
  });

  it('slugifies punctuation skills without collisions', () => {
    expect(slugifySkill('C')).toBe('c');
    expect(slugifySkill('C++')).toBe('cpp');
    expect(slugifySkill('C#')).toBe('csharp');
    expect(slugifySkill('F#')).toBe('fsharp');
    expect(slugifySkill('.NET')).toBe('dotnet');
    expect(slugifySkill('CI/CD')).toBe('cicd');
    expect(slugifySkill('Node.js')).toBe('nodejs');
    expect(slugifySkill('Next.js')).toBe('nextjs');
  });
});
