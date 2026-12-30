import { parseClientEnvironment } from "@/lib/env/schema";

export const clientEnv = parseClientEnvironment({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  APP_ENV:
    process.env.NODE_ENV === "production"
      ? "production"
      : process.env.NODE_ENV === "test"
        ? "test"
        : "development",
  NEXT_PUBLIC_OTEL_ENABLED: process.env.NEXT_PUBLIC_OTEL_ENABLED,
  NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE:
    process.env.NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE,
});
