import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    OTEL_EXPORTER_OTLP_ENDPOINT: "http://otel-collector:4318",
  },
}));
vi.mock("@/lib/logger/server-logger", () => ({
  serverLogger: {
    warn: vi.fn(),
  },
}));

import { POST } from "@/app/api/telemetry/v1/[signal]/route";

const params = (signal: string) => ({
  params: Promise.resolve({ signal }),
});

function telemetryRequest(
  path: string,
  body: BodyInit = new Uint8Array([1, 2, 3]),
  contentType = "application/x-protobuf",
): Request {
  return new Request(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      Origin: "http://localhost:3000",
      "Content-Type": contentType,
    },
    body,
  });
}

describe("OTLP telemetry proxy", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("forwards only supported signals to the configured collector", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 200 }));

    const response = await POST(
      telemetryRequest("/api/telemetry/v1/traces"),
      params("traces"),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [target, init] = fetchMock.mock.calls[0];
    expect(String(target)).toBe(
      "http://otel-collector:4318/v1/traces",
    );
    expect(init?.method).toBe("POST");
    expect((init?.headers as Headers).get("content-type")).toBe(
      "application/x-protobuf",
    );
    expect(init?.body).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("rejects unknown signals and cross-origin requests without forwarding", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");

    const unsupported = await POST(
      telemetryRequest("/api/telemetry/v1/logs"),
      params("logs"),
    );
    const crossOrigin = await POST(
      new Request("http://localhost:3000/api/telemetry/v1/traces", {
        method: "POST",
        headers: {
          Origin: "https://attacker.example",
          "Content-Type": "application/x-protobuf",
        },
        body: new Uint8Array([1]),
      }),
      params("traces"),
    );

    expect(unsupported.status).toBe(404);
    expect(crossOrigin.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enforces the payload limit before forwarding", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const request = new Request(
      "http://localhost:3000/api/telemetry/v1/metrics",
      {
        method: "POST",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "application/x-protobuf",
          "Content-Length": String(2 * 1024 * 1024 + 1),
        },
        body: new Uint8Array([1]),
      },
    );

    const response = await POST(request, params("metrics"));

    expect(response.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not expose collector failure details to the browser", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("private collector diagnostics", { status: 500 }),
    );

    const response = await POST(
      telemetryRequest("/api/telemetry/v1/metrics"),
      params("metrics"),
    );

    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
  });
});
