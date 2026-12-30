import { redactSensitiveData } from "@/lib/logger/redaction";

type BrowserLogContext = Record<string, unknown>;

const isProduction = process.env.NODE_ENV === "production";

function safeContext(context?: BrowserLogContext): Record<string, unknown> {
  if (!context) {
    return {};
  }

  return redactSensitiveData(context) as Record<string, unknown>;
}

export const clientLogger = {
  trace(message: string, context?: BrowserLogContext): void {
    if (!isProduction) {
      console.debug("[trace]", message, safeContext(context));
    }
  },
  debug(message: string, context?: BrowserLogContext): void {
    if (!isProduction) {
      console.debug("[debug]", message, safeContext(context));
    }
  },
  info(message: string, context?: BrowserLogContext): void {
    if (!isProduction) {
      console.info("[info]", message, safeContext(context));
    }
  },
  warn(message: string, context?: BrowserLogContext): void {
    console.warn("[warn]", message, safeContext(context));
  },
  error(message: string): void {
    void message;
    console.error("[error]", "An unexpected client error occurred");
  },
};
