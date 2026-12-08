import { CLINIC_CONFIG } from "@/config/clinic";

export class ApiError extends Error {
  status: number;
  code: string;
  requestId?: string;
  details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    requestId?: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.details = details;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
  if (typeof window !== "undefined") {
    if (token) {
      window.sessionStorage.setItem("sv_access_token", token);
    } else {
      window.sessionStorage.removeItem("sv_access_token");
    }
  }
}

export function getAccessToken(): string | null {
  if (inMemoryAccessToken) return inMemoryAccessToken;
  if (typeof window !== "undefined") {
    return window.sessionStorage.getItem("sv_access_token");
  }
  return null;
}

export function resolveApiBase(): string {
  if (typeof window !== "undefined") {
    return "/api/v1";
  }
  return CLINIC_CONFIG.apiBaseUrl;
}

export function resolveApiOrigin(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return new URL(CLINIC_CONFIG.apiBaseUrl).origin;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuth = true
): Promise<T> {
  const url = `${resolveApiBase()}${path}`;
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const token = getAccessToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const csrf = readCookie("csrf_token");
  if (csrf && !headers.has("X-CSRF-Token")) {
    headers.set("X-CSRF-Token", csrf);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: "include"
  });

  if (res.status === 401 && retryOnAuth && path !== "/auth/refresh" && path !== "/auth/login") {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return apiFetch<T>(path, init, false);
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new ApiError(
      res.status,
      errBody?.code || "API_ERROR",
      errBody?.message || "Request failed. Please try again.",
      errBody?.request_id,
      errBody?.details
    );
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

async function tryRefreshToken(): Promise<boolean> {
  try {
    const csrf = readCookie("csrf_token");
    const res = await fetch(`${resolveApiBase()}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: csrf ? { "X-CSRF-Token": csrf } : {}
    });
    if (!res.ok) {
      setAccessToken(null);
      return false;
    }
    const data = await res.json();
    if (data?.access_token) {
      setAccessToken(data.access_token);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
