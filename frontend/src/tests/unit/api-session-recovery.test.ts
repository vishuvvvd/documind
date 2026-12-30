// @vitest-environment jsdom

import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { browserApiRequest, browserApiStream } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("browser API session recovery", () => {
  afterEach(() => {
    document.cookie = "documind_csrf=; max-age=0; path=/";
    vi.unstubAllGlobals();
  });

  it("refreshes once after a 401 and retries the original request", async () => {
    document.cookie = "documind_csrf=test-csrf-token; path=/";
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(
          { code: "unauthorized", message: "Authentication required" },
          401,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ status: "refreshed" }))
      .mockResolvedValueOnce(
        jsonResponse({ items: [], total: 0, offset: 0, limit: 100 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      browserApiRequest(apiEndpoints.workspaces.list, {
        query: { offset: 0, limit: 100 },
      }),
    ).resolves.toMatchObject({ items: [], total: 0 });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1]?.[1]?.method).toBe("POST");
    expect(fetchMock.mock.calls[1]?.[1]?.credentials).toBe("include");
    expect(
      new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get("X-CSRF-Token"),
    ).toBe("test-csrf-token");
    expect(
      new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get("X-Request-ID"),
    ).toBe(
      new Headers(fetchMock.mock.calls[2]?.[1]?.headers).get("X-Request-ID"),
    );
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      "/api/backend/v1/auth/refresh",
    );
  });

  it("does not retry the original request when refresh is unauthorized", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(
          { code: "unauthorized", message: "Authentication required" },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          { code: "unauthorized", message: "Refresh token expired" },
          401,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      browserApiRequest(apiEndpoints.workspaces.list, {
        query: { offset: 0, limit: 100 },
      }),
    ).rejects.toMatchObject({ status: 401, code: "unauthorized" });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("coalesces concurrent unauthorized requests into one refresh", async () => {
    const unauthorized = () =>
      jsonResponse(
        { code: "unauthorized", message: "Authentication required" },
        401,
      );
    const success = () =>
      jsonResponse({ items: [], total: 0, offset: 0, limit: 100 });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(jsonResponse({ status: "refreshed" }))
      .mockResolvedValueOnce(success())
      .mockResolvedValueOnce(success());
    vi.stubGlobal("fetch", fetchMock);

    await Promise.all([
      browserApiRequest(apiEndpoints.workspaces.list, {
        query: { offset: 0, limit: 100 },
      }),
      browserApiRequest(apiEndpoints.workspaces.list, {
        query: { offset: 0, limit: 100 },
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(
      fetchMock.mock.calls.filter(
        ([, init]) => init?.method === "POST",
      ),
    ).toHaveLength(1);
  });

  it("cancels an SSE request promptly while session refresh is pending", async () => {
    let completeRefresh: ((response: Response) => void) | undefined;
    const refreshResponse = new Promise<Response>((resolve) => {
      completeRefresh = resolve;
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(
          { code: "unauthorized", message: "Authentication required" },
          401,
        ),
      )
      .mockReturnValueOnce(refreshResponse);
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    const streamRequest = browserApiStream(apiEndpoints.chat.stream, {
      body: {
        workspace_id: "workspace-1",
        conversation_id: "conversation-1",
        question: "Summarize the document",
        document_ids: [],
      },
      signal: controller.signal,
    });

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    controller.abort();
    await expect(streamRequest).rejects.toMatchObject({ name: "AbortError" });

    completeRefresh?.(jsonResponse({ status: "refreshed" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});
