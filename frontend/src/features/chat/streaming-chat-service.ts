import { browserApiStream } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type { ChatRequest } from "@/types/api";
import {
  SSEParser,
  type SSEMalformedPayload,
  type SSEPayload,
} from "@/features/chat/sse-parser";

export type StreamingChatOptions = {
  signal: AbortSignal;
  onEvent: (event: SSEPayload) => void;
  onMalformed?: (malformed: SSEMalformedPayload) => void;
};

export async function streamChatCompletion(
  request: ChatRequest,
  options: StreamingChatOptions,
): Promise<void> {
  const response = await browserApiStream<
    ChatRequest,
    Record<string, never>,
    Record<string, never>
  >(apiEndpoints.chat.stream, {
    body: request,
    signal: options.signal,
  });

  if (!response.body) {
    throw new Error("The chat stream response has no body.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SSEParser({
    onEvent: options.onEvent,
    onMalformed: options.onMalformed,
  });

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      parser.push(decoder.decode(value, { stream: true }));
    }

    const finalText = decoder.decode();
    if (finalText) {
      parser.push(finalText);
    }
    parser.finish();
  } finally {
    reader.releaseLock();
  }
}
