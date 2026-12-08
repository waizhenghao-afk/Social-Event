import { ApiErrorPayload, ApiResponse } from '../types/api';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api';

export const USE_MOCK_API =
  import.meta.env.VITE_USE_MOCK_API !== 'false';

const TOKEN_STORAGE_KEY = 'happenu_auth_token';

export class ApiClientError extends Error {
  status: number;
  errorCode?: string;

  constructor(message: string, status = 500, errorCode?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function getMockUserIdFromToken(): string | undefined {
  const token = getAuthToken();
  if (!token || !token.startsWith('mock_token_')) return undefined;
  return token.replace('mock_token_', '');
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiClientError(
      'Unable to connect to the HappenU Java backend server. Please verify the server is running.',
      0,
      'NETWORK_ERROR'
    );
  }

  let parsed: ApiResponse<T> | ApiErrorPayload | null = null;
  try {
    parsed = (await response.json()) as ApiResponse<T> | ApiErrorPayload;
  } catch {
    if (!response.ok) {
      throw new ApiClientError(`Server returned HTTP ${response.status}.`, response.status);
    }
  }

  const parsedAny = parsed as
    | (ApiResponse<T> & { ok?: boolean })
    | (ApiErrorPayload & { ok?: boolean; error?: { code?: string; message?: string } })
    | null;

  const isExplicitFailure =
    parsedAny !== null &&
    (parsedAny.success === false || parsedAny.ok === false);

  if (!response.ok || isExplicitFailure) {
    const errPayload = parsedAny as
      | (ApiErrorPayload & { error?: { code?: string; message?: string } })
      | null;
    throw new ApiClientError(
      errPayload?.message ??
        errPayload?.error?.message ??
        `Request failed with status ${response.status}.`,
      response.status,
      errPayload?.errorCode ?? errPayload?.error?.code
    );
  }

  return (parsed as ApiResponse<T>).data;
}
