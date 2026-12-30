import "server-only";

import { io } from "next/cache";
import {
  context,
  metrics,
  propagation,
  SpanKind,
  SpanStatusCode,
  trace,
} from "@opentelemetry/api";

import { serverEnv } from "@/lib/env/server";
import { getOrCreateRequestId } from "@/lib/logger/server-logger";
import {
  ApiNetworkError,
  ApiTimeoutError,
  parseApiErrorPayload,
} from "@/lib/api/errors";
import {
  buildApiPath,
  buildApiQuery,
  type ApiEndpoint,
} from "@/lib/api/endpoints";

type QueryValue =
  | string
  | number
  | boolean
  | readonly string[]
  | null
  | undefined;

export type ServerApiOptions<
  TRequest,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
> = {
  body?: TRequest | BodyInit;
  query?: TQuery;
  pathParams?: TPathParams;
  headers?: HeadersInit;
  timeoutMs?: number;
  requestId?: string;
  signal?: AbortSignal;
};

export type ServerApiResult<TResponse> = {
  data: TResponse;
  response: Response;
  requestId: string;
};

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  if ((response.headers.get("content-type") ?? "").includes("application/json")) {
    return response.json();
  }

  return response.text();
}

const serverApiMeter = metrics.getMeter("documind-web");
const serverApiRequests = serverApiMeter.createCounter("documind.api.server.requests", {
  description: "Server-side API requests by approved route and outcome",
  unit: "{request}",
});
const serverApiDuration = serverApiMeter.createHistogram(
  "documind.api.server.duration",
  {
    description: "Server-side API request duration",
    unit: "ms",
  },
);

function setTraceHeader(carrier: Headers, key: string, value: string): void {
  carrier.set(key, value);
}

export async function serverApiFetch<
  TResponse,
  TRequest = undefined,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
>(
  endpoint: ApiEndpoint<TRequest, TResponse, TPathParams, TQuery>,
  options: ServerApiOptions<TRequest, TQuery, TPathParams> = {},
): Promise<{ response: Response; requestId: string }> {
  await io();

  const headers = new Headers(options.headers);
  const requestId =
    options.requestId ??
    getOrCreateRequestId(headers);
  headers.set("X-Request-ID", requestId);

  const timeoutMs = options.timeoutMs ?? 30_000;
  const controller = new AbortController();
  let timedOut = false;
  const timeout =
    timeoutMs <= 0
      ? undefined
      : globalThis.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs);

  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener(
        "abort",
        () => controller.abort(),
        { once: true },
      );
    }
  }

  const path = options.pathParams
    ? buildApiPath(endpoint.path, options.pathParams)
    : endpoint.path;
  const query = options.query ? buildApiQuery(options.query) : "";
  const url = new URL(
    `${path}${query}`,
    serverEnv.BACKEND_INTERNAL_URL,
  );

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (
    options.body instanceof URLSearchParams ||
    options.body instanceof Blob ||
    options.body instanceof ArrayBuffer
  ) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }

  const span = trace.getTracer("documind-web").startSpan(
    `${endpoint.method} ${endpoint.path}`,
    {
      kind: SpanKind.CLIENT,
      attributes: {
        "http.request.method": endpoint.method,
        "http.route": endpoint.path,
      },
    },
  );
  const spanContext = trace.setSpan(context.active(), span);
  propagation.inject(spanContext, headers, { set: setTraceHeader });
  const startedAt = globalThis.performance.now();
  let outcome = "success";

  try {
    const response = await context.with(spanContext, () =>
      fetch(url, {
        method: endpoint.method,
        headers,
        body: endpoint.method === "GET" ? undefined : body,
        redirect: "error",
        signal: controller.signal,
      }),
    );
    span.setAttribute("http.response.status_code", response.status);
    if (response.status >= 500) {
      outcome = "http_error";
      span.setStatus({ code: SpanStatusCode.ERROR });
    }

    return { response, requestId };
  } catch (error) {
    outcome = timedOut ? "timeout" : "network_error";
    span.setAttribute(
      "error.type",
      error instanceof Error ? error.name : typeof error,
    );
    span.setStatus({ code: SpanStatusCode.ERROR });
    if (timedOut) {
      throw new ApiTimeoutError(timeoutMs);
    }
    throw new ApiNetworkError(error);
  } finally {
    globalThis.clearTimeout(timeout);
    serverApiRequests.add(1, {
      method: endpoint.method,
      route: endpoint.path,
      outcome,
    });
    serverApiDuration.record(globalThis.performance.now() - startedAt, {
      method: endpoint.method,
      route: endpoint.path,
      outcome,
    });
    span.end();
  }
}

export async function serverApiRequest<
  TResponse,
  TRequest = undefined,
  TQuery extends Record<string, QueryValue> = Record<string, QueryValue>,
  TPathParams extends Record<string, string> = Record<string, string>,
>(
  endpoint: ApiEndpoint<TRequest, TResponse, TPathParams, TQuery>,
  options: ServerApiOptions<TRequest, TQuery, TPathParams> = {},
): Promise<ServerApiResult<TResponse>> {
  const { response, requestId } = await serverApiFetch(
    endpoint,
    options,
  );
  const payload = await parseResponse(response);
  const responseRequestId =
    response.headers.get("X-Request-ID") ?? requestId;

  if (!response.ok) {
    throw parseApiErrorPayload(payload, response.status, responseRequestId);
  }

  return {
    data: payload as TResponse,
    response,
    requestId: responseRequestId,
  };
}
