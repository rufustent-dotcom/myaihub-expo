import { Platform } from 'react-native';
import type { GenerateRequest, GenerateResponse, HealthResponse } from './types';

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export function getApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return stripTrailingSlash(configured);
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8790';
  }
  return 'http://127.0.0.1:8790';
}

export function getNetworkingHint(): string {
  if (process.env.EXPO_PUBLIC_API_BASE_URL?.trim()) {
    return 'Using EXPO_PUBLIC_API_BASE_URL override from environment.';
  }
  if (Platform.OS === 'android') {
    return 'Android Emulator maps host localhost to 10.0.2.2:8790 (or run: adb reverse tcp:8790 tcp:8790).';
  }
  if (Platform.OS === 'ios') {
    return 'iOS Simulator reaches your local bridge at http://127.0.0.1:8790. Physical devices need your LAN IP.';
  }
  return 'Web reaches your local bridge at http://127.0.0.1:8790. Start it with: npm run bridge';
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  try {
    const payload = await response.json();
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : `Request failed with HTTP ${response.status}`;
    return new ApiError(message, response.status, payload?.code);
  } catch {
    return new ApiError(`Request failed with HTTP ${response.status}`, response.status);
  }
}

export async function fetchBridgeHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const url = `${getApiBaseUrl()}/api/health`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return response.json();
}

export async function generateCompletion(
  request: GenerateRequest,
  signal?: AbortSignal
): Promise<GenerateResponse> {
  const url = `${getApiBaseUrl()}/api/generate`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return response.json();
}
