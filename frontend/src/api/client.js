import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

// Access token lives strictly in JS memory (never localStorage or sessionStorage).
let inMemoryAccessToken = null;
let onSessionExpiredCallback = null;
let refreshPromise = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setOnSessionExpired(callback) {
  onSessionExpiredCallback = callback || null;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'DraftIQ',
  },
});

export function normalizeApiError(error) {
  if (error?.response?.data?.error) {
    return error.response.data.error;
  }
  if (error?.code === 'ECONNABORTED') {
    return {
      code: 'TIMEOUT',
      message: 'The request timed out. Please try again.',
      details: [],
    };
  }
  if (!error?.response) {
    return {
      code: 'NETWORK_ERROR',
      message:
        'Cannot reach the DraftIQ backend API. Confirm FastAPI is running at ' +
        API_BASE_URL +
        '.',
      details: [],
    };
  }
  return {
    code: 'HTTP_ERROR',
    message: error.message || 'Request failed.',
    details: [],
  };
}

apiClient.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

async function performSingleFlightRefresh() {
  if (!refreshPromise) {
    refreshPromise = apiClient
      .post('/auth/refresh', undefined, { _skipAuthRefresh: true })
      .then((res) => {
        const nextToken = res.data?.access_token || null;
        setAccessToken(nextToken);
        return nextToken;
      })
      .catch((err) => {
        setAccessToken(null);
        if (onSessionExpiredCallback) {
          onSessionExpiredCallback();
        }
        throw err;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error?.config;
    const status = error?.response?.status;
    const errCode = error?.response?.data?.error?.code;

    const shouldAttemptRefresh =
      original &&
      !original._retry &&
      !original._skipAuthRefresh &&
      status === 401 &&
      (errCode === 'TOKEN_EXPIRED' || errCode === 'UNAUTHENTICATED') &&
      !String(original.url || '').includes('/auth/login') &&
      !String(original.url || '').includes('/auth/register') &&
      !String(original.url || '').includes('/auth/refresh');

    if (shouldAttemptRefresh) {
      original._retry = true;
      try {
        const newToken = await performSingleFlightRefresh();
        if (newToken) {
          original.headers = original.headers || {};
          original.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(original);
        }
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
