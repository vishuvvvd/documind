import "server-only";

import { trace } from "@opentelemetry/api";
import pino, { type Logger } from "pino";

import { serverEnv } from "@/lib/env/server";
import { redactSensitiveData } from "@/lib/logger/redaction";
import { serializeError } from "@/lib/logger/serializers";
import type { ApiLogContext, LogContext } from "@/lib/logger/types";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]{16,128}$/;

function getTraceContext(): Pick<
  LogContext,
  "traceId" | "spanId" | "traceFlags"
> {
  const span = trace.getActiveSpan();
  const spanContext = span?.spanContext();

  if (!spanContext) {
    return {};
  }

  return {
    traceId: spanContext.traceId,
    spanId: spanContext.spanId,
    traceFlags: spanContext.traceFlags,
  };
}

export function getOrCreateRequestId(headers: Headers): string {
  const incoming = headers.get("x-request-id");

  if (incoming && REQUEST_ID_PATTERN.test(incoming.trim())) {
    return incoming.trim();
  }

  return globalThis.crypto.randomUUID();
}

export function createRequestContext(headers: Headers): LogContext {
  return {
    requestId: getOrCreateRequestId(headers),
    ...getTraceContext(),
  };
}

export function createForwardHeaders(
  incomingHeaders: Headers,
  requestId: string,
): Headers {
  const forwarded = new Headers(incomingHeaders);
  forwarded.delete("cookie");
  forwarded.delete("authorization");
  forwarded.delete("x-csrf-token");
  forwarded.set("x-request-id", requestId);
  return forwarded;
}

const loggerOptions: pino.LoggerOptions = {
  level: serverEnv.LOG_LEVEL,
  base: {
    service: serverEnv.OTEL_SERVICE_NAME,
  },
};

if (
  process.env.NODE_ENV === "development" &&
  serverEnv.APP_ENV === "development"
) {
  loggerOptions.transport = {
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "SYS:standard",
      ignore: "pid,hostname",
    },
  };
}

const logger: Logger = pino(loggerOptions);

function contextWithTrace(context: LogContext): LogContext {
  return {
    ...getTraceContext(),
    ...context,
  };
}

export const serverLogger = {
  trace(message: string, context?: Record<string, unknown>): void {
    logger.trace(redactSensitiveData(context ?? {}) as object, message);
  },
  debug(message: string, context?: Record<string, unknown>): void {
    logger.debug(redactSensitiveData(context ?? {}) as object, message);
  },
  info(message: string, context?: Record<string, unknown>): void {
    logger.info(redactSensitiveData(context ?? {}) as object, message);
  },
  warn(message: string, context?: Record<string, unknown>): void {
    logger.warn(redactSensitiveData(context ?? {}) as object, message);
  },
  error(message: string, context?: Record<string, unknown>): void {
    logger.error(redactSensitiveData(context ?? {}) as object, message);
  },
  fatal(message: string, context?: Record<string, unknown>): void {
    logger.fatal(redactSensitiveData(context ?? {}) as object, message);
  },
  logApiRequest(context: ApiLogContext): void {
    logger.info(
      redactSensitiveData(contextWithTrace(context)) as object,
      "BFF API request completed",
    );
  },
  logServerException(error: unknown, context: LogContext, message = "Server exception"): void {
    logger.error(
      {
        ...contextWithTrace(context),
        error: serializeError(error),
      },
      message,
    );
  },
  logBffProxyFailure(
    error: unknown,
    context: LogContext & { method: string; route: string },
  ): void {
    logger.warn(
      {
        ...contextWithTrace(context),
        error: serializeError(error),
        event: "bff_proxy_failure",
      },
      "BFF proxy request failed",
    );
  },
  logStreamingFailure(
    error: unknown,
    context: LogContext & { route: string },
  ): void {
    logger.warn(
      {
        ...contextWithTrace(context),
        error: serializeError(error),
        event: "streaming_failure",
      },
      "BFF streaming request failed",
    );
  },
};

export type ServerLogger = typeof serverLogger;
