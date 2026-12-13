import { API_BASE_URL } from "@/lib/api-config";

const TOKEN_KEY = "admin.access_token";
const REFRESH_KEY = "admin.refresh_token";

export type StoredTokens = {
  access: string | null;
  refresh: string | null;
};

export type ApiResult<T> =
  | { ok: true; status: number; data: T | null; message: string }
  | { ok: false; status: number; data: null; message: string };

export type ApiRequestOptions<TBody = unknown> = {
  method?: string;
  body?: TBody;
  query?: Record<string, string | number | boolean | null | undefined>;
  retry?: boolean;
  useAuth?: boolean;
  /** Give up waiting for the server after this long. Default 15 seconds. */
  timeoutMs?: number;
};

/**
 * On a weak mobile connection (or right after iOS wakes the app) a request can hang for a minute or
 * more. Waiting that long leaves the screen loading; failing fast lets it show an error and retry.
 */
const REQUEST_TIMEOUT_MS = 15_000;
export const ADMIN_TOKENS_CLEARED_EVENT = "admin:tokens-cleared";

/** fetch() that is cancelled if the server does not answer in time or an external signal aborts. */
export async function fetchWithTimeout(
  input: string,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

type TokenResponse = {
  access_token?: unknown;
};

type ApiErrorPayload = {
  message?: unknown;
  msg?: unknown;
  result?: { message?: unknown } | null;
};

export function getStoredTokens(): StoredTokens {
  if (typeof window === "undefined") return { access: null, refresh: null };
  return {
    access: window.localStorage.getItem(TOKEN_KEY),
    refresh: window.localStorage.getItem(REFRESH_KEY),
  };
}

export function storeTokens({ access, refresh }: Partial<StoredTokens>): void {
  if (typeof window === "undefined") return;
  if (access) window.localStorage.setItem(TOKEN_KEY, access);
  if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  window.dispatchEvent(new Event(ADMIN_TOKENS_CLEARED_EVENT));
}

type RefreshOutcome =
  | { status: "ok"; token: string }
  | { status: "unauthorized" }
  | { status: "transient" };

let refreshInFlight: Promise<RefreshOutcome> | null = null;

/** Several requests can discover an expired token at once: they all share one refresh call. */
function refreshAccessToken(): Promise<RefreshOutcome> {
  refreshInFlight ??= requestNewAccessToken().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function requestNewAccessToken(): Promise<RefreshOutcome> {
  const { refresh } = getStoredTokens();
  if (!refresh) return { status: "unauthorized" };

  let response: Response;
  try {
    response = await fetchWithTimeout(
      `${API_BASE_URL}/api/refresh`,
      { method: "POST", headers: { Authorization: `Bearer ${refresh}` } },
      REQUEST_TIMEOUT_MS,
    );
  } catch {
    return { status: "transient" };
  }

  if (response.status === 401 || response.status === 403 || response.status === 422) {
    return { status: "unauthorized" };
  }
  if (!response.ok) return { status: "transient" };

  const result: unknown = await response.json().catch(() => null);
  if (!result || typeof result !== "object") return { status: "transient" };
  const accessToken = (result as TokenResponse).access_token;
  if (typeof accessToken !== "string" || !accessToken) return { status: "transient" };

  storeTokens({ access: accessToken });
  return { status: "ok", token: accessToken };
}

/**
 * Call the backend with the admin JWT. Retries once after a token refresh on 401.
 * Returns { ok, status, data, message }. Never throws on HTTP errors.
 */
export async function apiRequest<T = unknown, TBody = unknown>(
  path: string,
  { method = "GET", body, query, retry = true, useAuth = true, timeoutMs = REQUEST_TIMEOUT_MS }: ApiRequestOptions<TBody> = {},
): Promise<ApiResult<T>> {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const { access } = useAuth ? getStoredTokens() : { access: null };
  let response: Response;
  try {
    response = await fetchWithTimeout(
      url.toString(),
      {
        method,
        headers: {
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      },
      timeoutMs,
    );
  } catch (error) {
    return { ok: false, status: 0, data: null, message: isAbort(error) ? "Request timed out" : "Network error" };
  }

  if (response.status === 401 && retry && useAuth) {
    const outcome = await refreshAccessToken();
    if (outcome.status === "ok") {
      return apiRequest<T, TBody>(path, {
        method,
        body,
        query,
        retry: false,
        useAuth,
        timeoutMs,
      });
    }
    if (outcome.status === "transient") {
      return {
        ok: false,
        status: 0,
        data: null,
        message: "Temporary server error while refreshing session. Please retry.",
      };
    }
    clearTokens();
    return {
      ok: false,
      status: 401,
      data: null,
      message: "Session expired. Please sign in again.",
    };
  }

  const json: unknown = await response.json().catch(() => null);
  const payload =
    json && typeof json === "object" && "data" in json ? json.data : json;
  const errorPayload =
    json && typeof json === "object" ? (json as ApiErrorPayload) : null;
  const message =
    errorPayload?.message ??
    errorPayload?.msg ??
    errorPayload?.result?.message;

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data: null,
      message:
        typeof message === "string"
          ? message
          : `Request failed (${response.status})`,
    };
  }

  return {
    ok: true,
    status: response.status,
    data: (payload ?? null) as T | null,
    message: typeof message === "string" ? message : "",
  };
}
