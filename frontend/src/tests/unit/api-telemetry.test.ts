import { context, propagation, trace } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import {
  StackContextManager,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/client", () => ({
  clientEnv: {
    OTEL_ENABLED: true,
    APP_ENV: "test",
  },
}));

import { withApiRequestTelemetry } from "@/lib/observability/api";

beforeAll(() => {
  context.setGlobalContextManager(new StackContextManager());
  trace.setGlobalTracerProvider(new TracerProvider());
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
});

describe("browser API telemetry", () => {
  it("injects W3C trace context without changing the API response", async () => {
    const headers = new Headers();
    const result = await withApiRequestTelemetry(
      "GET",
      "/api/v1/health",
      headers,
      async (telemetry) => {
        telemetry.setResponseStatus(200);
        return { status: "ok" };
      },
    );

    expect(result).toEqual({ status: "ok" });
    expect(headers.get("traceparent")).toMatch(
      /^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/,
    );
  });
});
