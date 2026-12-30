import { browserApiRequest } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
} from "@/types/api";

let refreshPromise: Promise<AuthResponse> | null = null;

export async function loginUser(
  request: LoginRequest,
): Promise<AuthResponse> {
  return browserApiRequest(apiEndpoints.auth.login, { body: request });
}

export async function registerUser(
  request: RegisterRequest,
): Promise<AuthResponse> {
  return browserApiRequest(apiEndpoints.auth.register, { body: request });
}

export async function getCurrentUser(): Promise<AuthResponse> {
  return browserApiRequest<AuthResponse, undefined>(apiEndpoints.auth.me);
}

export function refreshSession(): Promise<AuthResponse> {
  if (refreshPromise) {
    return refreshPromise;
  }

  const promise = browserApiRequest<AuthResponse, undefined>(
    apiEndpoints.auth.refresh,
  ).finally(() => {
    refreshPromise = null;
  });
  refreshPromise = promise;
  return promise;
}

export async function restoreSession(): Promise<AuthResponse> {
  return getCurrentUser();
}

export async function logoutUser(): Promise<{ status: string }> {
  return browserApiRequest(apiEndpoints.auth.logout);
}
