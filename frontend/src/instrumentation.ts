let otelStarted = false;

export async function register(): Promise<void> {
  if (
    otelStarted ||
    process.env.NEXT_RUNTIME !== "nodejs" ||
    !process.env.OTEL_EXPORTER_OTLP_ENDPOINT
  ) {
    return;
  }

  const [
    { serverEnv },
    { NodeSDK },
    { OTLPMetricExporter },
    { OTLPTraceExporter },
    { resourceFromAttributes },
    { PeriodicExportingMetricReader },
    { ParentBasedSampler, TraceIdRatioBasedSampler },
  ] = await Promise.all([
    import("@/lib/env/server"),
    import("@opentelemetry/sdk-node"),
    import("@opentelemetry/exporter-metrics-otlp-http"),
    import("@opentelemetry/exporter-trace-otlp-http"),
    import("@opentelemetry/resources"),
    import("@opentelemetry/sdk-metrics"),
    import("@opentelemetry/sdk-trace"),
  ]);
  const endpoint = serverEnv.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!endpoint) {
    return;
  }
  const baseUrl = endpoint.replace(/\/+$/, "");
  const sdk = new NodeSDK({
    serviceName: serverEnv.OTEL_SERVICE_NAME,
    resource: resourceFromAttributes({
      "service.name": serverEnv.OTEL_SERVICE_NAME,
      "deployment.environment.name": serverEnv.APP_ENV,
    }),
    sampler: new ParentBasedSampler({
      root: new TraceIdRatioBasedSampler(serverEnv.OTEL_TRACES_SAMPLE_RATE),
    }),
    traceExporter: new OTLPTraceExporter({
      url: `${baseUrl}/v1/traces`,
    }),
    metricReaders: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: `${baseUrl}/v1/metrics`,
        }),
        exportIntervalMillis: serverEnv.OTEL_METRICS_EXPORT_INTERVAL_MS,
      }),
    ],
    instrumentations: [],
  });

  sdk.start();
  const { registerNodeSdkShutdown } = await import(
    "@/lib/observability/node-shutdown"
  );
  registerNodeSdkShutdown(sdk);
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
