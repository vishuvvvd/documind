import "server-only";

import { parseServerEnvironment } from "@/lib/env/schema";

export const serverEnv = parseServerEnvironment({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  BACKEND_INTERNAL_URL: process.env.BACKEND_INTERNAL_URL,
  APP_ENV: process.env.APP_ENV,
  NODE_ENV: process.env.NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL,
  NEXT_PUBLIC_OTEL_ENABLED: process.env.NEXT_PUBLIC_OTEL_ENABLED,
  NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE:
    process.env.NEXT_PUBLIC_OTEL_TRACES_SAMPLE_RATE,
  OTEL_SERVICE_NAME: process.env.OTEL_SERVICE_NAME,
  OTEL_EXPORTER_OTLP_ENDPOINT: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
  OTEL_TRACES_SAMPLE_RATE: process.env.OTEL_TRACES_SAMPLE_RATE,
  OTEL_METRICS_EXPORT_INTERVAL_MS:
    process.env.OTEL_METRICS_EXPORT_INTERVAL_MS,
});
