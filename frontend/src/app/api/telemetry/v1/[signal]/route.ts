import { serverEnv } from "@/lib/env/server";
import { serverLogger } from "@/lib/logger/server-logger";

const MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 3_000;
const SUPPORTED_SIGNALS = new Set(["traces", "metrics"]);

class PayloadTooLargeError extends Error {}

async function readLimitedBody(
  request: Request,
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) {
    return new Uint8Array();
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      totalBytes += value.byteLength;
      if (totalBytes > MAX_PAYLOAD_BYTES) {
        await reader.cancel();
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const payload = new Uint8Array(new ArrayBuffer(totalBytes));
  let offset = 0;
  for (const chunk of chunks) {
    payload.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return payload;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ signal: string }> },
): Promise<Response> {
  const { signal } = await context.params;
  if (!SUPPORTED_SIGNALS.has(signal)) {
    return new Response(null, { status: 404 });
  }

  const expectedOrigin = new URL(serverEnv.NEXT_PUBLIC_APP_URL).origin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return new Response(null, { status: 403 });
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  if (
    contentType !== "application/x-protobuf" &&
    contentType !== "application/json"
  ) {
    return new Response(null, { status: 415 });
  }

  const contentLength = request.headers.get("content-length");
  if (
    contentLength !== null &&
    (!/^\d+$/.test(contentLength) ||
      Number(contentLength) > MAX_PAYLOAD_BYTES)
  ) {
    return new Response(null, { status: 413 });
  }

  const contentEncoding = request.headers.get("content-encoding");
  if (contentEncoding && !["identity", "gzip"].includes(contentEncoding)) {
    return new Response(null, { status: 415 });
  }

  const endpoint = serverEnv.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!endpoint) {
    return new Response(null, { status: 503 });
  }

  let payload: Uint8Array<ArrayBuffer>;
  try {
    payload = await readLimitedBody(request);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return new Response(null, { status: 413 });
    }
    serverLogger.warn("OTLP telemetry request body could not be read", {
      event: "otel_proxy_invalid_body",
      signal,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return new Response(null, { status: 400 });
  }

  const baseUrl = endpoint.replace(/\/+$/, "");
  const target = new URL(`${baseUrl}/v1/${signal}`);
  const headers = new Headers({ "Content-Type": contentType });
  if (contentEncoding) {
    headers.set("Content-Encoding", contentEncoding);
  }

  try {
    const upstream = await fetch(target, {
      method: "POST",
      headers,
      body: payload,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      redirect: "error",
    });
    if (!upstream.ok) {
      serverLogger.warn("OTLP telemetry collector rejected an export", {
        event: "otel_collector_rejected_export",
        signal,
        status: upstream.status,
      });
      return new Response(null, { status: 502 });
    }

    const responseBody = await upstream.arrayBuffer();
    const responseHeaders = new Headers();
    const upstreamContentType = upstream.headers.get("content-type");
    if (upstreamContentType) {
      responseHeaders.set("content-type", upstreamContentType);
    }
    return new Response(responseBody.byteLength ? responseBody : null, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch (error) {
    serverLogger.warn("OTLP telemetry collector is unavailable", {
      event: "otel_collector_unavailable",
      signal,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return new Response(null, { status: 503 });
  }
}
