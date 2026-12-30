import { z } from "zod";

export const appEnvironmentSchema = z.enum([
  "development",
  "test",
  "production",
]);

export const logLevelSchema = z.enum([
  "trace",
  "debug",
  "info",
  "warn",
  "error",
  "fatal",
]);

export const environmentInputSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().trim().url("NEXT_PUBLIC_APP_URL must be a valid URL").optional(),
  BACKEND_INTERNAL_URL: z.string().trim().url("BACKEND_INTERNAL_URL must be a valid URL").optional(),
  APP_ENV: appEnvironmentSchema.optional(),
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),
  LOG_LEVEL: logLevelSchema.optional(),
  OTEL_SERVICE_NAME: z.string().trim().min(1).optional(),
  OTEL_EXPORTER_OTLP_ENDPOINT: z
    .string()
    .trim()
    .url("OTEL_EXPORTER_OTLP_ENDPOINT must be a valid URL")
    .optional()
    .or(z.literal("")),
});

export type EnvironmentInput = {
  NEXT_PUBLIC_APP_URL?: string;
  BACKEND_INTERNAL_URL?: string;
  APP_ENV?: string;
  NODE_ENV?: string;
  LOG_LEVEL?: string;
  OTEL_SERVICE_NAME?: string;
  OTEL_EXPORTER_OTLP_ENDPOINT?: string;
};

export type ServerEnvironment = {
  NEXT_PUBLIC_APP_URL: string;
  BACKEND_INTERNAL_URL: string;
  APP_ENV: z.infer<typeof appEnvironmentSchema>;
  LOG_LEVEL: z.infer<typeof logLevelSchema>;
  OTEL_SERVICE_NAME: string;
  OTEL_EXPORTER_OTLP_ENDPOINT: string | undefined;
};

export type ClientEnvironment = {
  NEXT_PUBLIC_APP_URL: string;
  APP_ENV: z.infer<typeof appEnvironmentSchema>;
};

function getAppEnvironment(input: EnvironmentInput): z.infer<typeof appEnvironmentSchema> {
  if (input.APP_ENV) {
    const parsed = appEnvironmentSchema.safeParse(input.APP_ENV);
    if (parsed.success) {
      return parsed.data;
    }
  }

  if (input.NODE_ENV === "production") {
    return "production";
  }

  if (input.NODE_ENV === "test") {
    return "test";
  }

  return "development";
}

function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${path}${issue.message}`;
    })
    .join("; ");
}

export function parseServerEnvironment(input: EnvironmentInput): ServerEnvironment {
  const APP_ENV = getAppEnvironment(input);
  const parsed = environmentInputSchema.safeParse({ ...input, APP_ENV });

  if (!parsed.success) {
    throw new Error(`Invalid server environment configuration: ${formatIssues(parsed.error)}`);
  }

  if (APP_ENV === "production") {
    const missing: string[] = [];

    if (!parsed.data.NEXT_PUBLIC_APP_URL) {
      missing.push("NEXT_PUBLIC_APP_URL");
    }

    if (!parsed.data.BACKEND_INTERNAL_URL) {
      missing.push("BACKEND_INTERNAL_URL");
    }

    if (missing.length > 0) {
      throw new Error(
        `Missing required production environment configuration: ${missing.join(", ")}`,
      );
    }
  }

  return Object.freeze({
    NEXT_PUBLIC_APP_URL:
      parsed.data.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    BACKEND_INTERNAL_URL:
      parsed.data.BACKEND_INTERNAL_URL ?? "http://localhost:8000",
    APP_ENV,
    LOG_LEVEL: parsed.data.LOG_LEVEL ?? "info",
    OTEL_SERVICE_NAME: parsed.data.OTEL_SERVICE_NAME ?? "documind-web",
    OTEL_EXPORTER_OTLP_ENDPOINT:
      parsed.data.OTEL_EXPORTER_OTLP_ENDPOINT || undefined,
  });
}

export function parseClientEnvironment(input: EnvironmentInput): ClientEnvironment {
  const APP_ENV = getAppEnvironment(input);
  const clientInputSchema = z.object({
    NEXT_PUBLIC_APP_URL: z
      .string()
      .trim()
      .url("NEXT_PUBLIC_APP_URL must be a valid URL")
      .optional(),
    APP_ENV: appEnvironmentSchema,
  });
  const parsed = clientInputSchema.safeParse({
    NEXT_PUBLIC_APP_URL: input.NEXT_PUBLIC_APP_URL,
    APP_ENV,
  });

  if (!parsed.success) {
    throw new Error(`Invalid client environment configuration: ${formatIssues(parsed.error)}`);
  }

  if (APP_ENV === "production" && !parsed.data.NEXT_PUBLIC_APP_URL) {
    throw new Error(
      "Missing required production environment configuration: NEXT_PUBLIC_APP_URL",
    );
  }

  return Object.freeze({
    NEXT_PUBLIC_APP_URL:
      parsed.data.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    APP_ENV,
  });
}
