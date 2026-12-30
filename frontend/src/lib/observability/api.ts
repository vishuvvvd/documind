import {
  context,
  metrics,
  propagation,
  SpanKind,
  SpanStatusCode,
  trace,
  type Context,
} from "@opentelemetry/api";

import { clientEnv } from "@/lib/env/client";

const INSTRUMENTATION_NAME = "documind-web";
const API_TRACER = trace.getTracer(INSTRUMENTATION_NAME);
const API_METER = metrics.getMeter(INSTRUMENTATION_NAME);
const API_REQUESTS = API_METER.createCounter("documind.api.requests", {
  description: "Browser API requests by approved route and outcome",
  unit: "{request}",
});
const API_DURATION = API_METER.createHistogram("documind.api.duration", {
  description: "Browser API request duration",
  unit: "ms",
});

type ApiRequestTelemetry = {
  setResponseStatus(status: number): void;
};

function setHeader(carrier: Headers, key: string, value: string): void {
  carrier.set(key, value);
}

export async function withApiRequestTelemetry<T>(
  method: string,
  route: string,
  headers: Headers,
  operation: (telemetry: ApiRequestTelemetry) => Promise<T>,
): Promise<T> {
  const startedAt = globalThis.performance.now();
  const span = clientEnv.OTEL_ENABLED
    ? API_TRACER.startSpan(`${method} ${route}`, {
        kind: SpanKind.CLIENT,
        attributes: {
          "http.request.method": method,
          "http.route": route,
        },
      })
    : undefined;
  const activeContext: Context = span
    ? trace.setSpan(context.active(), span)
    : context.active();
  let responseStatus: number | undefined;
  let outcome = "success";

  return context.with(activeContext, async () => {
    if (span) {
      propagation.inject(context.active(), headers, { set: setHeader });
    }

    try {
      return await operation({
        setResponseStatus(status: number) {
          responseStatus = status;
          span?.setAttribute("http.response.status_code", status);
          if (status >= 400) {
            span?.setStatus({ code: SpanStatusCode.ERROR });
            outcome = "http_error";
          }
        },
      });
    } catch (error) {
      outcome =
        error instanceof DOMException && error.name === "AbortError"
          ? "cancelled"
          : "error";
      span?.setAttribute(
        "error.type",
        error instanceof Error ? error.name : typeof error,
      );
      span?.setStatus({ code: SpanStatusCode.ERROR });
      throw error;
    } finally {
      const attributes = { method, route, outcome };
      API_REQUESTS.add(1, attributes);
      API_DURATION.record(
        globalThis.performance.now() - startedAt,
        attributes,
      );
      if (responseStatus !== undefined && responseStatus >= 400) {
        span?.setAttribute("error.http_status_code", responseStatus);
      }
      span?.end();
    }
  });
}
