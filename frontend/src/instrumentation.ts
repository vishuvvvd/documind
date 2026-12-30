let otelStarted = false;

export async function register(): Promise<void> {
  if (otelStarted || !process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    return;
  }

  const [{ NodeSDK }, { OTLPTraceExporter }] = await Promise.all([
    import("@opentelemetry/sdk-node"),
    import("@opentelemetry/exporter-trace-otlp-http"),
  ]);

  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || "documind-web",
    traceExporter: new OTLPTraceExporter({
      url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT,
    }),
  });

  sdk.start();
  otelStarted = true;
}

export async function onRequestError(
  error: Error & { digest?: string },
  request: { path: string; method: string; headers: Record<string, string | undefined> },
  context: { routerKind: string; routePath?: string; routeType?: string },
): Promise<void> {
  void context;
  const requestId =
    request.headers["x-request-id"] || globalThis.crypto.randomUUID();
  const safeMessage = error.message.replace(
    /((?:password|passwd|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|csrf[_ -]?token)\s*[=:]\s*)[^\s,&]+/gi,
    "$1[REDACTED]",
  );

  console.error(
    JSON.stringify({
      level: "error",
      event: "next_request_error",
      requestId,
      method: request.method,
      route: request.path,
      error: {
        name: error.name,
        message: safeMessage,
      },
    }),
  );
}
