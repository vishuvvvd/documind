"use client";

import { context, metrics, propagation, trace } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTLPMetricExporter } from "@opentelemetry/exporter-metrics-otlp-http";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  MeterProvider,
  PeriodicExportingMetricReader,
} from "@opentelemetry/sdk-metrics";
import {
  BatchSpanProcessor,
  ParentBasedSampler,
  TraceIdRatioBasedSampler,
  TracerProvider,
} from "@opentelemetry/sdk-trace";
import { ZoneContextManager } from "@opentelemetry/context-zone";
import { onCLS, onFCP, onINP, onLCP, onTTFB } from "web-vitals";
import { clientEnv } from "@/lib/env/client";

const INSTRUMENTATION_NAME = "documind-web";

let initialized = false;
let browserErrorCounter:
  | ReturnType<ReturnType<typeof metrics.getMeter>["createCounter"]>
  | undefined;

function initializeBrowserMetrics(): void {
  const meter = metrics.getMeter(INSTRUMENTATION_NAME);
  browserErrorCounter = meter.createCounter("documind.browser.errors", {
    description: "Uncaught browser JavaScript errors",
    unit: "{error}",
  });

  const vitalHistograms = new Map(
    ["CLS", "FCP", "INP", "LCP", "TTFB"].map((name) => [
      name,
      meter.createHistogram(`documind.web.vitals.${name.toLowerCase()}`, {
        description: `Web Vitals ${name} measurement`,
        unit: name === "CLS" ? "1" : "ms",
      }),
    ]),
  );

  const report = (metric: {
    name: string;
    value: number;
    rating: string;
  }) => {
    vitalHistograms
      .get(metric.name)
      ?.record(metric.value, { rating: metric.rating });
  };
  onCLS(report);
  onFCP(report);
  onINP(report);
  onLCP(report);
  onTTFB(report);

  window.addEventListener("error", () => {
    browserErrorCounter?.add(1, { type: "javascript_error" });
  });
  window.addEventListener("unhandledrejection", () => {
    browserErrorCounter?.add(1, { type: "unhandled_rejection" });
  });
}

export function initializeClientObservability(): void {
  if (initialized || typeof window === "undefined" || !clientEnv.OTEL_ENABLED) {
    return;
  }

  const origin = window.location.origin;
  const resource = resourceFromAttributes({
    "service.name": "documind-web",
    "deployment.environment.name": clientEnv.APP_ENV,
  });
  const meterProvider = new MeterProvider({
    resource,
    readers: [
      new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
          url: `${origin}/api/telemetry/v1/metrics`,
        }),
        exportIntervalMillis: 15_000,
      }),
    ],
  });
  const tracerProvider = new TracerProvider({
    resource,
    sampler: new ParentBasedSampler({
      root: new TraceIdRatioBasedSampler(
        clientEnv.OTEL_TRACES_SAMPLE_RATE,
      ),
    }),
    spanProcessors: [
      new BatchSpanProcessor({
        exporter: new OTLPTraceExporter({
          url: `${origin}/api/telemetry/v1/traces`,
        }),
      }),
    ],
  });

  context.setGlobalContextManager(new ZoneContextManager());
  trace.setGlobalTracerProvider(tracerProvider);
  metrics.setGlobalMeterProvider(meterProvider);
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());
  initializeBrowserMetrics();
  initialized = true;
}
