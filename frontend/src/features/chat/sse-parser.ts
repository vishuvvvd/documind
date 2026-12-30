import { z } from "zod";

const citationSchema = z.object({
  source_number: z.number(),
  document_id: z.string(),
  chunk_id: z.string(),
  page_numbers: z.array(z.number()),
  score: z.number(),
});

export const citationsPayloadSchema = z.object({
  text: z.string().optional(),
  citations: z.array(citationSchema),
});

export const tokenPayloadSchema = z.object({
  text: z.string(),
});

export const donePayloadSchema = z.object({
  text: z.string().optional(),
  usage: z
    .object({
      input_tokens: z.number().optional(),
      output_tokens: z.number().optional(),
      total_tokens: z.number().optional(),
    })
    .optional(),
  provider: z.string().optional(),
  model: z.string().optional(),
});

export const errorPayloadSchema = z.object({
  text: z.string(),
});

export type SSEPayload =
  | { event: "citations"; data: z.infer<typeof citationsPayloadSchema> }
  | { event: "token"; data: z.infer<typeof tokenPayloadSchema> }
  | { event: "done"; data: z.infer<typeof donePayloadSchema> }
  | { event: "error"; data: z.infer<typeof errorPayloadSchema> };

export type SSEMalformedPayload = {
  event: string;
  reason: "invalid_json" | "invalid_payload";
};

export type SSEParserCallbacks = {
  onEvent: (event: SSEPayload) => void;
  onMalformed?: (malformed: SSEMalformedPayload) => void;
};

function parsePayload(
  eventName: string,
  parsedJson: unknown,
):
  | { ok: true; payload: SSEPayload }
  | { ok: false; reason: "invalid_payload" } {
  if (eventName === "citations") {
    const parsed = citationsPayloadSchema.safeParse(parsedJson);
    return parsed.success
      ? { ok: true, payload: { event: "citations", data: parsed.data } }
      : { ok: false, reason: "invalid_payload" };
  }
  if (eventName === "token") {
    const parsed = tokenPayloadSchema.safeParse(parsedJson);
    return parsed.success
      ? { ok: true, payload: { event: "token", data: parsed.data } }
      : { ok: false, reason: "invalid_payload" };
  }
  if (eventName === "done") {
    const parsed = donePayloadSchema.safeParse(parsedJson);
    return parsed.success
      ? { ok: true, payload: { event: "done", data: parsed.data } }
      : { ok: false, reason: "invalid_payload" };
  }
  if (eventName === "error") {
    const parsed = errorPayloadSchema.safeParse(parsedJson);
    return parsed.success
      ? { ok: true, payload: { event: "error", data: parsed.data } }
      : { ok: false, reason: "invalid_payload" };
  }

  return { ok: false, reason: "invalid_payload" };
}

export class SSEParser {
  private buffer = "";
  private pendingCarriageReturn = false;

  constructor(private readonly callbacks: SSEParserCallbacks) {}

  push(chunk: string): void {
    const chunkWithPendingCR =
      this.pendingCarriageReturn ? `\r${chunk}` : chunk;
    this.pendingCarriageReturn = false;
    this.buffer += chunkWithPendingCR;

    if (this.buffer.endsWith("\r")) {
      this.buffer = this.buffer.slice(0, -1);
      this.pendingCarriageReturn = true;
    }

    this.buffer = this.buffer.replace(/\r\n?/g, "\n");

    while (true) {
      const frameIndex = this.buffer.indexOf("\n\n");
      if (frameIndex === -1) {
        return;
      }

      const frame = this.buffer.slice(0, frameIndex);
      this.buffer = this.buffer.slice(frameIndex + 2);
      this.processFrame(frame);
    }
  }

  finish(): void {
    if (this.pendingCarriageReturn) {
      this.pendingCarriageReturn = false;
      this.buffer += "\n";
    }

    if (!this.buffer.trim()) {
      this.buffer = "";
      return;
    }

    const finalFrame = this.buffer.replace(/\r\n?/g, "\n");
    this.buffer = "";
    this.processFrame(finalFrame);
  }

  private processFrame(frame: string): void {
    let eventName = "";
    const dataLines: string[] = [];

    for (const line of frame.split("\n")) {
      if (!line || line.startsWith(":")) {
        continue;
      }

      if (line.startsWith("event:")) {
        eventName = line.slice("event:".length).trim();
        continue;
      }

      if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trimStart());
      }
    }

    if (!eventName || dataLines.length === 0) {
      return;
    }

    const dataText = dataLines.join("\n");
    let parsedJson: unknown;

    try {
      parsedJson = JSON.parse(dataText);
    } catch {
      this.callbacks.onMalformed?.({
        event: eventName,
        reason: "invalid_json",
      });
      return;
    }

    const parsed = parsePayload(eventName, parsedJson);
    if (!parsed.ok) {
      this.callbacks.onMalformed?.({
        event: eventName,
        reason: parsed.reason,
      });
      return;
    }

    this.callbacks.onEvent(parsed.payload);
  }
}
