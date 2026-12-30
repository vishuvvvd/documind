import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  context as otelContext,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
} from "@opentelemetry/api";

import {
  getApprovedApiRoute,
  isApprovedApiMethod,
  isApprovedApiPath,
  type HttpMethod,
} from "@/lib/api/endpoints";
import { ApiNetworkError, ApiTimeoutError } from "@/lib/api/errors";
import { serverApiFetch } from "@/lib/api/server-client";
import { serverLogger } from "@/lib/logger/server-logger";

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

const RESPONSE_HEADERS = [
  "accept-ranges",
  "cache-control",
  "content-disposition",
  "content-language",
  "content-length",
  "content-type",
  "etag",
  "last-modified",
  "x-accel-buffering",
  "x-request-id",
] as const;

function getMethod(request: NextRequest): HttpMethod | null {
  if (request.method === "GET") return "GET";
  if (request.method === "POST") return "POST";
  if (request.method === "PUT") return "PUT";
  if (request.method === "PATCH") return "PATCH";
  if (request.method === "DELETE") return "DELETE";
  return null;
}

function getRequestId(request: NextRequest): string | undefined {
  const incoming = request.headers.get("X-Request-ID");
  return incoming && /^[A-Za-z0-9._:-]{16,128}$/.test(incoming)
    ? incoming
    : undefined;
}

function copyRelevantResponseHeaders(upstream: Response, requestId: string): Headers {
  const headers = new Headers();

  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }

  headers.set("X-Request-ID", requestId);

  const withGetSetCookie = upstream.headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof withGetSetCookie.getSetCookie === "function") {
    for (const cookie of withGetSetCookie.getSetCookie()) {
      headers.append("Set-Cookie", cookie);
    }
  } else {
    const setCookie = upstream.headers.get("Set-Cookie");
    if (setCookie) {
      headers.set("Set-Cookie", setCookie);
    }
  }

  return headers;
}

async function proxyRequest(request: NextRequest, context: RouteContext) {
  const startedAt = globalThis.performance.now();
  const { path } = await context.params;

  if (path[0] !== "v1") {
    return NextResponse.json(
      { code: "not_found", message: "This API namespace is not available." },
      { status: 404 },
    );
  }

  const backendPath = `/api/v1/${path.slice(1).join("/")}`;
  if (!isApprovedApiPath(backendPath)) {
    return NextResponse.json(
      { code: "not_found", message: "This API route is not available." },
      { status: 404 },
    );
  }

  const method = getMethod(request);
  if (!method) {
    return NextResponse.json(
      { code: "method_not_allowed", message: "This HTTP method is not allowed." },
      { status: 405, headers: { Allow: "GET, POST, PUT, PATCH, DELETE" } },
    );
  }
  if (!isApprovedApiMethod(backendPath, method)) {
    return NextResponse.json(
      { code: "method_not_allowed", message: "This HTTP method is not allowed." },
      { status: 405, headers: { Allow: "GET, POST, PUT, PATCH, DELETE" } },
    );
  }

  const forwardedHeaders = new Headers();
  for (const name of [
    "accept",
    "authorization",
    "content-type",
    "cookie",
    "origin",
    "x-csrf-token",
    "x-request-id",
  ]) {
    const value = request.headers.get(name);
    if (value) {
      forwardedHeaders.set(name, value);
    }
  }

  const body =
    method === "GET" || method === "DELETE"
      ? undefined
      : await request.arrayBuffer();
  const requestId = getRequestId(request);

  try {
    const { response, requestId: resolvedRequestId } = await serverApiFetch(
      { method, path: `${backendPath}${request.nextUrl.search}` },
      {
        body,
        headers: forwardedHeaders,
        requestId,
        signal: request.signal,
        timeoutMs: 30_000,
      },
    );

    serverLogger.logApiRequest({
      requestId: resolvedRequestId,
      method,
      route: backendPath,
      status: response.status,
      durationMs: Math.round(globalThis.performance.now() - startedAt),
    });

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: copyRelevantResponseHeaders(response, resolvedRequestId),
    });
  } catch (error) {
    const resolvedRequestId =
      requestId ?? globalThis.crypto.randomUUID();

    if (error instanceof ApiTimeoutError) {
      serverLogger.logBffProxyFailure(error, {
        requestId: resolvedRequestId,
        method,
        route: backendPath,
      });
      return NextResponse.json(
        { code: "timeout", message: "The upstream API timed out." },
        { status: 504, headers: { "X-Request-ID": resolvedRequestId } },
      );
    }

    if (error instanceof ApiNetworkError) {
      serverLogger.logBffProxyFailure(error, {
        requestId: resolvedRequestId,
        method,
        route: backendPath,
      });
      return NextResponse.json(
        { code: "network_error", message: "The upstream API is unavailable." },
        { status: 502, headers: { "X-Request-ID": resolvedRequestId } },
      );
    }

    serverLogger.logBffProxyFailure(error, {
      requestId: resolvedRequestId,
      method,
      route: backendPath,
    });
    return NextResponse.json(
      { code: "bad_gateway", message: "The upstream API request failed." },
      { status: 502, headers: { "X-Request-ID": resolvedRequestId } },
    );
  }
}

async function proxy(request: NextRequest, routeContext: RouteContext) {
  const { path } = await routeContext.params;
  const backendPath =
    path[0] === "v1" ? `/api/v1/${path.slice(1).join("/")}` : "";
  const endpointRoute = getApprovedApiRoute(backendPath);
  const route = endpointRoute
    ? endpointRoute.replace("/api/v1", "/api/backend/v1")
    : "/api/backend/*";
  const carrier: Record<string, string> = {};
  for (const name of ["traceparent", "tracestate"]) {
    const value = request.headers.get(name);
    if (value) {
      carrier[name] = value;
    }
  }
  const parentContext = propagation.extract(ROOT_CONTEXT, carrier);

  return otelContext.with(parentContext, () =>
    trace.getTracer("documind-web").startActiveSpan(
      `${request.method} ${route}`,
      {
        kind: SpanKind.SERVER,
        attributes: {
          "http.request.method": request.method,
          "http.route": route,
        },
      },
      async (span) => {
        try {
          const response = await proxyRequest(request, routeContext);
          span.setAttribute("http.response.status_code", response.status);
          if (response.status >= 500) {
            span.setStatus({ code: SpanStatusCode.ERROR });
          }
          return response;
        } catch (error) {
          span.setAttribute(
            "error.type",
            error instanceof Error ? error.name : typeof error,
          );
          span.setStatus({ code: SpanStatusCode.ERROR });
          throw error;
        } finally {
          span.end();
        }
      },
    ),
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  return proxy(request, context);
}
