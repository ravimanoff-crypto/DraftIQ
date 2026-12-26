import axios from 'axios';

// Configured HTTP client ready for backend integration in Phase 3+.
// No mock interceptors or fake responses are installed here.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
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
  return {
    code: 'NETWORK_ERROR',
    message: 'Backend API is not connected in this Phase 2 UI preview.',
    details: [],
  };
}
