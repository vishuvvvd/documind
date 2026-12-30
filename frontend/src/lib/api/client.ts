import { clientEnv } from "@/lib/env/client";
import {
  ApiNetworkError,
  ApiTimeoutError,
  parseApiErrorPayload,
} from "@/lib/api/errors";
import {
  apiEndpoints,
  buildApiPath,
  buildApiQuery,
  type ApiEndpoint,
} from "@/lib/api/endpoints";
import { withApiRequestTelemetry } from "@/lib/observability/api";

type QueryValue =
  | string
  | number
  | boolean
  | readonly string[]
  | null
  | undefined;

export type BrowserApiOptions<
  TRequest,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
> = {
  body?: TRequest | FormData | URLSearchParams | Blob;
  query?: TQuery;
  pathParams?: TPathParams;
  timeoutMs?: number;
  requestId?: string;
  headers?: HeadersInit;
  signal?: AbortSignal;
};

function createRequestId(incoming?: string): string {
  if (incoming && /^[A-Za-z0-9._:-]{16,128}$/.test(incoming)) {
    return incoming;
  }

  return globalThis.crypto.randomUUID();
}

function readCsrfToken(): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }

  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("documind_csrf="));

  return match ? decodeURIComponent(match.slice("documind_csrf=".length)) : undefined;
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
}

let refreshRequest: Promise<boolean> | null = null;

function shouldRefreshSession(path: string): boolean {
  return (
    path !== apiEndpoints.auth.login.path &&
    path !== apiEndpoints.auth.register.path &&
    path !== apiEndpoints.auth.refresh.path
  );
}

function refreshSessionOnce(origin: string): Promise<boolean> {
  if (refreshRequest) {
    return refreshRequest;
  }

  const requestId = createRequestId();
  const timeoutMs = 10_000;
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(
    () => controller.abort(),
    timeoutMs,
  );
  const headers = new Headers({
    Accept: "application/json",
    "X-Request-ID": requestId,
  });
  const csrfToken = readCsrfToken();
  if (csrfToken) {
    headers.set("X-CSRF-Token", csrfToken);
  }

  const request = (async () => {
    let response: Response;
    try {
      response = await withApiRequestTelemetry(
        "POST",
        apiEndpoints.auth.refresh.path,
        headers,
        async (telemetry) => {
          const refreshResponse = await fetch(
            new URL(
              apiEndpoints.auth.refresh.path.replace(
                /^\/api\/v1/,
                "/api/backend/v1",
              ),
              origin,
            ),
            {
              method: "POST",
              headers,
              credentials: "include",
              signal: controller.signal,
            },
          );
          telemetry.setResponseStatus(refreshResponse.status);
          return refreshResponse;
        },
      );
    } catch (error) {
      if (controller.signal.aborted) {
        throw new ApiTimeoutError(timeoutMs);
      }
      if (error instanceof TypeError) {
        throw new ApiNetworkError(error);
      }
      throw error;
    } finally {
      globalThis.clearTimeout(timeout);
    }

    if (response.status === 401) {
      await response.arrayBuffer();
      return false;
    }

    if (!response.ok) {
      const payload = await parseResponse(response);
      throw parseApiErrorPayload(
        payload,
        response.status,
        response.headers.get("X-Request-ID") ?? requestId,
      );
    }

    await response.arrayBuffer();
    return true;
  })();

  refreshRequest = request;
  return request.finally(() => {
    if (refreshRequest === request) {
      refreshRequest = null;
    }
  });
}

function waitForAbortable<T>(
  promise: Promise<T>,
  signal: AbortSignal | null | undefined,
): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(new DOMException("Request cancelled", "AbortError"));
  }

  return new Promise<T>((resolve, reject) => {
    const cleanup = () => signal.removeEventListener("abort", abort);
    const abort = () => {
      cleanup();
      reject(new DOMException("Request cancelled", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });
    promise.then(
      (value) => {
        cleanup();
        resolve(value);
      },
      (error: unknown) => {
        cleanup();
        reject(error);
      },
    );
  });
}

async function fetchWithSessionRecovery(
  url: URL,
  init: RequestInit,
  endpointPath: string,
): Promise<Response> {
  const response = await fetch(url, init);
  if (
    response.status !== 401 ||
    !shouldRefreshSession(endpointPath) ||
    !(await waitForAbortable(
      refreshSessionOnce(url.origin),
      init.signal,
    ))
  ) {
    return response;
  }

  await response.body?.cancel();
  return fetch(url, init);
}

export async function browserApiRequest<
  TResponse,
  TRequest = undefined,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
>(
  endpoint: ApiEndpoint<TRequest, TResponse, TPathParams, TQuery>,
  options: BrowserApiOptions<TRequest, TQuery, TPathParams> = {},
): Promise<TResponse> {
  const requestId = createRequestId(options.requestId);
  const timeoutMs = options.timeoutMs ?? 30_000;
  const timeoutController = new AbortController();
  const timeout = globalThis.setTimeout(() => timeoutController.abort(), timeoutMs);
  const forwardController = new AbortController();

  const abortForwarded = () => forwardController.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      abortForwarded();
    } else {
      options.signal.addEventListener("abort", abortForwarded, { once: true });
    }
  }

  const abortFromTimeout = () => forwardController.abort();
  timeoutController.signal.addEventListener("abort", abortFromTimeout, {
    once: true,
  });

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  headers.set("X-Request-ID", requestId);

  if (endpoint.method !== "GET" && !headers.has("X-CSRF-Token")) {
    const csrfToken = readCsrfToken();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (
    options.body instanceof URLSearchParams ||
    options.body instanceof Blob
  ) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const path = options.pathParams
    ? buildApiPath(endpoint.path, options.pathParams)
    : endpoint.path;
  const query = options.query
    ? buildApiQuery(options.query)
    : "";
  const origin =
    typeof window === "undefined"
      ? clientEnv.NEXT_PUBLIC_APP_URL
      : window.location.origin;
  const bffPath = path.replace(/^\/api\/v1/, "/api/backend/v1");
  const url = new URL(`${bffPath}${query}`, origin);

  try {
    return await withApiRequestTelemetry(
      endpoint.method,
      endpoint.path,
      headers,
      async (telemetry) => {
        const response = await fetchWithSessionRecovery(
          url,
          {
            method: endpoint.method,
            headers,
            body: endpoint.method === "GET" ? undefined : body,
            credentials: "include",
            signal: forwardController.signal,
          },
          endpoint.path,
        );
        telemetry.setResponseStatus(response.status);
        const payload = await parseResponse(response);
        const responseRequestId =
          response.headers.get("X-Request-ID") ?? requestId;

        if (!response.ok) {
          throw parseApiErrorPayload(
            payload,
            response.status,
            responseRequestId,
          );
        }

        return payload as TResponse;
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      if (timeoutController.signal.aborted) {
        throw new ApiTimeoutError(timeoutMs);
      }
    }

    if (
      error instanceof TypeError ||
      (error instanceof DOMException &&
        error.name !== "AbortError")
    ) {
      throw new ApiNetworkError(error);
    }

    throw error;
  } finally {
    globalThis.clearTimeout(timeout);
    if (options.signal) {
      options.signal.removeEventListener("abort", abortForwarded);
    }
  }
}

export async function browserApiStream<
  TRequest,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
>(
  endpoint: ApiEndpoint<TRequest, unknown, TPathParams, TQuery>,
  options: BrowserApiOptions<TRequest, TQuery, TPathParams>,
): Promise<Response> {
  const requestId = createRequestId(options.requestId);
  const timeoutMs = options.timeoutMs;
  const timeoutController = new AbortController();
  const timeout =
    timeoutMs === undefined
      ? undefined
      : globalThis.setTimeout(() => timeoutController.abort(), timeoutMs);
  const forwardController = new AbortController();
  const abortForwarded = () => forwardController.abort();
  if (options.signal) {
    if (options.signal.aborted) {
      abortForwarded();
    } else {
      options.signal.addEventListener("abort", abortForwarded, { once: true });
    }
  }

  timeoutController.signal.addEventListener(
    "abort",
    () => forwardController.abort(),
    { once: true },
  );
  const headers = new Headers(options.headers);
  headers.set("Accept", "text/event-stream");
  headers.set("X-Request-ID", requestId);

  if (endpoint.method !== "GET") {
    const csrfToken = readCsrfToken();
    if (csrfToken) {
      headers.set("X-CSRF-Token", csrfToken);
    }
  }

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const path = options.pathParams
    ? buildApiPath(endpoint.path, options.pathParams)
    : endpoint.path;
  const query = options.query ? buildApiQuery(options.query) : "";

  try {
    const origin =
      typeof window === "undefined"
        ? clientEnv.NEXT_PUBLIC_APP_URL
        : window.location.origin;
    const bffPath = path.replace(/^\/api\/v1/, "/api/backend/v1");
    return await withApiRequestTelemetry(
      endpoint.method,
      endpoint.path,
      headers,
      async (telemetry) => {
        const response = await fetchWithSessionRecovery(
          new URL(`${bffPath}${query}`, origin),
          {
            method: endpoint.method,
            headers,
            body: endpoint.method === "GET" ? undefined : body,
            credentials: "include",
            signal: forwardController.signal,
          },
          endpoint.path,
        );
        telemetry.setResponseStatus(response.status);

        if (!response.ok) {
          const payload = await parseResponse(response);
          throw parseApiErrorPayload(
            payload,
            response.status,
            response.headers.get("X-Request-ID") ?? requestId,
          );
        }

        return response;
      },
    );
  } catch (error) {
    if (
      timeoutMs !== undefined &&
      timeoutController.signal.aborted
    ) {
      throw new ApiTimeoutError(timeoutMs);
    }
    if (error instanceof TypeError) {
      throw new ApiNetworkError(error);
    }
    throw error;
  } finally {
    if (timeout !== undefined) {
      globalThis.clearTimeout(timeout);
    }
    if (options.signal) {
      options.signal.removeEventListener("abort", abortForwarded);
    }
  }
}

export type BrowserUploadOptions = {
  timeoutMs?: number;
  requestId?: string;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
};

export async function browserApiUpload<TResponse>(
  form: FormData,
  options: BrowserUploadOptions = {},
): Promise<TResponse> {
  const requestId = createRequestId(options.requestId);
  const timeoutMs = options.timeoutMs ?? 30_000;
  const origin =
    typeof window === "undefined"
      ? clientEnv.NEXT_PUBLIC_APP_URL
      : window.location.origin;

  const telemetryHeaders = new Headers();
  return withApiRequestTelemetry(
    "POST",
    apiEndpoints.documents.upload.path,
    telemetryHeaders,
    (telemetry) => new Promise<TResponse>((resolve, reject) => {
    let xhr: XMLHttpRequest | null = null;
    let settled = false;
    let timedOut = false;
    let highestProgress = 0;
    const timeout = globalThis.setTimeout(() => {
      timedOut = true;
      xhr?.abort();
      settleError(new ApiTimeoutError(timeoutMs));
    }, timeoutMs);

    const cleanup = () => {
      globalThis.clearTimeout(timeout);
      options.signal?.removeEventListener("abort", abort);
    };
    const settleError = (error: unknown) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const settleSuccess = (payload: TResponse) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(payload);
    };
    const abort = () => {
      xhr?.abort();
      settleError(new DOMException("Upload cancelled", "AbortError"));
    };

    if (options.signal) {
      if (options.signal.aborted) {
        abort();
        return;
      } else {
        options.signal.addEventListener("abort", abort, { once: true });
      }
    }

    const send = (retried: boolean) => {
      if (settled) return;
      const currentXhr = new XMLHttpRequest();
      xhr = currentXhr;

      currentXhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          highestProgress = Math.max(
            highestProgress,
            Math.min(100, Math.round((event.loaded / event.total) * 100)),
          );
          options.onProgress?.(highestProgress);
        }
      };

      currentXhr.onload = () => {
        const responseRequestId =
          currentXhr.getResponseHeader("X-Request-ID") ?? requestId;

        let payload: unknown;
        try {
          payload = currentXhr.responseText
            ? JSON.parse(currentXhr.responseText)
            : undefined;
        } catch {
          payload = currentXhr.responseText;
        }

        if (currentXhr.status === 401 && !retried) {
          void waitForAbortable(
            refreshSessionOnce(origin),
            options.signal,
          )
            .then((refreshed) => {
              if (settled) return;
              if (refreshed) {
                send(true);
                return;
              }
              telemetry.setResponseStatus(currentXhr.status);
              settleError(
                parseApiErrorPayload(
                  payload,
                  currentXhr.status,
                  responseRequestId,
                ),
              );
            })
            .catch(settleError);
          return;
        }

        if (currentXhr.status >= 200 && currentXhr.status < 300) {
          telemetry.setResponseStatus(currentXhr.status);
          settleSuccess(payload as TResponse);
          return;
        }

        telemetry.setResponseStatus(currentXhr.status);
        settleError(
          parseApiErrorPayload(
            payload,
            currentXhr.status,
            responseRequestId,
          ),
        );
      };

      currentXhr.onerror = () => {
        settleError(new ApiNetworkError(new Error("Upload network failure")));
      };

      currentXhr.onabort = () => {
        if (timedOut) {
          settleError(new ApiTimeoutError(timeoutMs));
        } else if (!options.signal?.aborted) {
          settleError(new DOMException("Upload cancelled", "AbortError"));
        }
      };

      const headers = new Headers(telemetryHeaders);
      headers.set("Accept", "application/json");
      headers.set("X-Request-ID", requestId);
      const csrfToken = readCsrfToken();
      if (csrfToken) {
        headers.set("X-CSRF-Token", csrfToken);
      }

      currentXhr.open(
        "POST",
        new URL(
          apiEndpoints.documents.upload.path.replace(
            /^\/api\/v1/,
            "/api/backend/v1",
          ),
          origin,
        ).toString(),
      );
      currentXhr.withCredentials = true;
      headers.forEach((value, name) =>
        currentXhr.setRequestHeader(name, value),
      );
      currentXhr.send(form);
    };

    send(false);
  }),
  );
}
