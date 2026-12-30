import type { NodeSDK } from "@opentelemetry/sdk-node";

export function registerNodeSdkShutdown(sdk: NodeSDK): void {
  process.once("beforeExit", () => {
    void sdk.shutdown().catch((error: unknown) => {
      console.error(
        JSON.stringify({
          level: "warn",
          event: "otel_shutdown_failed",
          errorType: error instanceof Error ? error.name : typeof error,
        }),
      );
    });
  });
}
