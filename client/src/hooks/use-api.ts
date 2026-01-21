// client/src/hooks/use-api.ts
// API client hook with authentication

import { useCallback } from 'react';
import { useAuthStore } from '@/stores/auth.store';

interface ApiOptions extends RequestInit {
  params?: Record<string, string | number | undefined>;
}

interface ApiErrorResponse {
  code: string;
  message: string;
  details?: Array<{ field?: string; message: string }>;
}

export class ApiError extends Error {
  code: string;
  details?: Array<{ field?: string; message: string }>;
  status: number;

  constructor(status: number, error: ApiErrorResponse) {
    super(error.message);
    this.code = error.code;
    this.details = error.details;
    this.status = status;
  }
}

export function useApi() {
  const { token, clearAuth } = useAuthStore();

  const request = useCallback(
    async <T>(endpoint: string, options: ApiOptions = {}): Promise<T> => {
      const { params, ...fetchOptions } = options;

      // Build URL with query params
      let url = endpoint.startsWith('/') ? `/api${endpoint}` : `/api/${endpoint}`;
      if (params) {
        const searchParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            searchParams.append(key, String(value));
          }
        });
        const queryString = searchParams.toString();
        if (queryString) {
          url += `?${queryString}`;
        }
      }

      // Build headers
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(fetchOptions.headers as Record<string, string>),
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(url, {
        ...fetchOptions,
        headers,
      });

      // Handle 204 No Content
      if (response.status === 204) {
        return undefined as T;
      }

      const data = await response.json();

      if (!response.ok) {
        // Handle 401 - clear auth and redirect
        if (response.status === 401) {
          clearAuth();
          window.location.href = '/login';
        }

        throw new ApiError(response.status, data.error);
      }

      return data.data;
    },
    [token, clearAuth]
  );

  const get = useCallback(
    <T>(endpoint: string, params?: Record<string, string | number | undefined>) =>
      request<T>(endpoint, { method: 'GET', params }),
    [request]
  );

  const post = useCallback(
    <T>(endpoint: string, body?: unknown) =>
      request<T>(endpoint, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      }),
    [request]
  );

  const patch = useCallback(
    <T>(endpoint: string, body?: unknown) =>
      request<T>(endpoint, {
        method: 'PATCH',
        body: body ? JSON.stringify(body) : undefined,
      }),
    [request]
  );

  const put = useCallback(
    <T>(endpoint: string, body?: unknown) =>
      request<T>(endpoint, {
        method: 'PUT',
        body: body ? JSON.stringify(body) : undefined,
      }),
    [request]
  );

  const del = useCallback(
    <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
    [request]
  );

  const upload = useCallback(
    async <T>(endpoint: string, file: File, fieldName: string = 'file'): Promise<T> => {
      const url = endpoint.startsWith('/') ? `/api${endpoint}` : `/api/${endpoint}`;

      const formData = new FormData();
      formData.append(fieldName, file);

      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 401) {
          clearAuth();
          window.location.href = '/login';
        }
        throw new ApiError(response.status, data.error);
      }

      return data.data;
    },
    [token, clearAuth]
  );

  return {
    request,
    get,
    post,
    patch,
    put,
    del,
    upload,
  };
}
