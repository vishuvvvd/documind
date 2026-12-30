import { describe, expect, it, vi } from "vitest";

import {
  SSEParser,
  type SSEPayload,
} from "@/features/chat/sse-parser";

vi.mock("@/lib/api/client", () => ({
  browserApiStream: vi.fn(),
}));

import { browserApiStream } from "@/lib/api/client";
import { streamChatCompletion } from "@/features/chat/streaming-chat-service";

function collectEvents(chunks: string[]) {
  const events: SSEPayload[] = [];
  const malformed: Array<{ event: string; reason: string }> = [];
  const parser = new SSEParser({
    onEvent: (event) => events.push(event),
    onMalformed: (value) =>
      malformed.push({ event: value.event, reason: value.reason }),
  });

  for (const chunk of chunks) {
    parser.push(chunk);
  }
  parser.finish();

  return { events, malformed };
}

describe("SSE streaming parser", () => {
  it("handles fragmented frames and CRLF line endings", () => {
    const result = collectEvents([
      "eve",
      "nt: token\r",
      "\ndata: {\"text\":\"Hel",
      "lo\"}\r\n\r",
      "\n",
    ]);

    expect(result.events).toEqual([
      { event: "token", data: { text: "Hello" } },
    ]);
  });

  it("handles multiple events in one chunk", () => {
    const result = collectEvents([
      [
        "event: citations",
        'data: {"text":"","citations":[{"source_number":1,"document_id":"document-1","chunk_id":"chunk-1","page_numbers":[2],"score":0.9}]}',
        "",
        "event: token",
        'data: {"text":"Answer"}',
        "",
      ].join("\n"),
    ]);

    expect(result.events).toHaveLength(2);
    expect(result.events[0]?.event).toBe("citations");
    expect(result.events[1]).toEqual({
      event: "token",
      data: { text: "Answer" },
    });
  });

  it("reports malformed JSON and invalid payloads", () => {
    const result = collectEvents([
      "event: token\ndata: {bad json}\n\n",
      'event: citations\ndata: {"text":"","citations":"bad"}\n\n',
    ]);

    expect(result.malformed).toEqual([
      { event: "token", reason: "invalid_json" },
      { event: "citations", reason: "invalid_payload" },
    ]);
  });

  it("dispatches an incomplete final frame on finish", () => {
    const result = collectEvents([
      'event: done\ndata: {"provider":"none","model":"none"}',
    ]);

    expect(result.events).toEqual([
      {
        event: "done",
        data: { provider: "none", model: "none" },
      },
    ]);
  });

  it("supports error events", () => {
    const result = collectEvents([
      'event: error\ndata: {"text":"The provider request failed"}\n\n',
    ]);

    expect(result.events).toEqual([
      {
        event: "error",
        data: { text: "The provider request failed" },
      },
    ]);
  });

  it("supports AbortController cancellation", () => {
    const controller = new AbortController();
    const callback = vi.fn();

    controller.signal.addEventListener("abort", callback, { once: true });
    controller.abort();

    expect(controller.signal.aborted).toBe(true);
    expect(callback).toHaveBeenCalledOnce();
  });

  it("propagates stream network interruption", async () => {
    vi.mocked(browserApiStream).mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          pull(controller) {
            controller.error(new Error("network interrupted"));
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } },
      ),
    );

    await expect(
      streamChatCompletion(
        {
          workspace_id: "workspace-1",
          conversation_id: "conversation-1",
          question: "Hello",
          document_ids: [],
        },
        {
          signal: new AbortController().signal,
          onEvent: vi.fn(),
        },
      ),
    ).rejects.toThrow("network interrupted");
  });

  it("propagates AbortController cancellation", async () => {
    vi.mocked(browserApiStream).mockRejectedValueOnce(
      new DOMException("The operation was aborted", "AbortError"),
    );

    await expect(
      streamChatCompletion(
        {
          workspace_id: "workspace-1",
          conversation_id: "conversation-1",
          question: "Hello",
          document_ids: [],
        },
        {
          signal: new AbortController().signal,
          onEvent: vi.fn(),
        },
      ),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
