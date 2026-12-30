import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    BACKEND_INTERNAL_URL: "http://mock-fastapi.test",
  },
}));
vi.mock("@/lib/logger/server-logger", () => ({
  getOrCreateRequestId: (headers: Headers) =>
    headers.get("X-Request-ID") ?? "00000000-0000-4000-8000-000000000000",
  serverLogger: {
    logApiRequest: vi.fn(),
    logBffProxyFailure: vi.fn(),
  },
}));

import { GET, PATCH, POST } from "@/app/api/backend/[...path]/route";

const context = (path: string[]) => ({
  params: Promise.resolve({ path }),
});

describe("Next.js BFF proxy", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("forwards approved GET requests, query parameters and request IDs", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "X-Request-ID": "contract-bff-check-12345678",
          "Set-Cookie": "documind_csrf=test-token; Path=/; HttpOnly=false",
        },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3000/api/backend/v1/documents?workspace_id=workspace-1&limit=10",
      {
        headers: {
          "X-Request-ID": "contract-bff-check-12345678",
          Cookie: "documind_access=mock-access",
        },
      },
    );

    const response = await GET(request, context(["v1", "documents"]));

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      "http://mock-fastapi.test/api/v1/documents?workspace_id=workspace-1&limit=10",
    );
    expect((init?.headers as Headers).get("cookie")).toBe(
      "documind_access=mock-access",
    );
    expect((init?.headers as Headers).get("x-request-id")).toBe(
      "contract-bff-check-12345678",
    );
    expect(response.headers.get("set-cookie")).toContain("documind_csrf=");
  });

  it("rejects paths outside the /api/v1 endpoint registry", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    const request = new NextRequest(
      "http://localhost:3000/api/backend/v1/not-a-backend-route",
    );

    const response = await GET(
      request,
      context(["v1", "not-a-backend-route"]),
    );

    expect(response.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("preserves multipart content type and body bytes", async () => {
    const form = new FormData();
    form.set("workspace_id", "workspace-1");
    form.set("file", new Blob(["hello"], { type: "text/plain" }), "hello.txt");

    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ id: "document-1" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3000/api/backend/v1/documents",
      { method: "POST", body: form },
    );

    const response = await POST(request, context(["v1", "documents"]));

    expect(response.status).toBe(201);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.body).toBeInstanceOf(ArrayBuffer);
    expect(
      (init?.headers as Headers).get("content-type"),
    ).toContain("multipart/form-data");
  });

  it("streams SSE response bodies without converting them to JSON", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode('event: token\ndata: {"text":"hello"}\n\n'),
        );
        controller.close();
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          "X-Accel-Buffering": "no",
        },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3000/api/backend/v1/chat/stream",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace_id: "workspace-1",
          conversation_id: "conversation-1",
          question: "Hello",
        }),
      },
    );

    const response = await POST(request, context(["v1", "chat", "stream"]));

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(response.headers.get("x-accel-buffering")).toBe("no");
    expect(await response.text()).toContain('event: token');
  });

  it("preserves upstream status codes", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: "not_found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const request = new NextRequest(
      "http://localhost:3000/api/backend/v1/workspaces/workspace-1",
      { method: "PATCH", body: JSON.stringify({ name: "Updated" }), headers: { "Content-Type":"application/json" } },
    );

    const response = await PATCH(
      request,
      context(["v1", "workspaces", "workspace-1"]),
    );

    expect(response.status).toBe(404);
  });
});
