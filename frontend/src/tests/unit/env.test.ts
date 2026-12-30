import { describe, expect, it } from "vitest";

import {
  parseClientEnvironment,
  parseServerEnvironment,
  type EnvironmentInput,
} from "../../lib/env/schema";

describe("environment configuration", () => {
  it("uses development defaults", () => {
    const env = parseServerEnvironment({
      NODE_ENV: "development",
    });

    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3000");
    expect(env.BACKEND_INTERNAL_URL).toBe("http://localhost:8000");
    expect(env.APP_ENV).toBe("development");
  });

  it("accepts valid explicitly configured server values", () => {
    const env = parseServerEnvironment({
      APP_ENV: "production",
      NEXT_PUBLIC_APP_URL: "https://app.documind.example",
      BACKEND_INTERNAL_URL: "http://documind-backend:8000",
      LOG_LEVEL: "warn",
      OTEL_SERVICE_NAME: "documind-web",
      OTEL_EXPORTER_OTLP_ENDPOINT: "https://otel.example",
    });

    expect(env.BACKEND_INTERNAL_URL).toBe("http://documind-backend:8000");
    expect(env.LOG_LEVEL).toBe("warn");
  });

  it("fails fast when required production server variables are missing", () => {
    expect(() =>
      parseServerEnvironment({
        APP_ENV: "production",
      }),
    ).toThrow(
      "Missing required production environment configuration: NEXT_PUBLIC_APP_URL, BACKEND_INTERNAL_URL",
    );
  });

  it("fails fast when a production URL is invalid", () => {
    expect(() =>
      parseServerEnvironment({
        APP_ENV: "production",
        NEXT_PUBLIC_APP_URL: "not-a-url",
        BACKEND_INTERNAL_URL: "http://localhost:8000",
      }),
    ).toThrow("Invalid server environment configuration");
  });

  it("returns no server-only values from client configuration", () => {
    const input: EnvironmentInput = {
      NODE_ENV: "development",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      BACKEND_INTERNAL_URL: "http://localhost:8000",
    };

    const client = parseClientEnvironment(input);

    expect(client).toEqual({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      APP_ENV: "development",
      OTEL_ENABLED: false,
      OTEL_TRACES_SAMPLE_RATE: 1,
    });
  });

  it("validates telemetry sampling and metric export settings", () => {
    const env = parseServerEnvironment({
      NODE_ENV: "development",
      OTEL_TRACES_SAMPLE_RATE: "0.25",
      OTEL_METRICS_EXPORT_INTERVAL_MS: "5000",
    });

    expect(env.OTEL_TRACES_SAMPLE_RATE).toBe(0.25);
    expect(env.OTEL_METRICS_EXPORT_INTERVAL_MS).toBe(5000);
    expect(() =>
      parseServerEnvironment({
        NODE_ENV: "development",
        OTEL_TRACES_SAMPLE_RATE: "1.5",
      }),
    ).toThrow("Invalid server environment configuration");
  });
});
