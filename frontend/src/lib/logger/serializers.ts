import { redactSensitiveData } from "./redaction";
import type { ApiLogContext, LogContext } from "./types";

export type SerializedError = {
  name: string;
  message: string;
  digest?: string;
  stack?: string;
};

export function serializeError(error: unknown): SerializedError {
  if (error instanceof Error) {
    const redacted = redactSensitiveData(error) as {
      name: string;
      message: string;
      stack?: string;
      digest?: string;
    };

    return {
      name: redacted.name,
      message: redacted.message,
      ...(redacted.digest ? { digest: redacted.digest } : {}),
      ...(redacted.stack ? { stack: redacted.stack } : {}),
    };
  }

  return {
    name: "UnknownError",
    message: typeof error === "string" ? String(redactSensitiveData(error)) : "Unknown error",
  };
}

export function serializeLogContext(context: LogContext): Record<string, unknown> {
  const redacted = redactSensitiveData(context) as Record<string, unknown>;
  return redacted;
}

export function serializeApiEvent(context: ApiLogContext): Record<string, unknown> {
  return serializeLogContext(context);
}
