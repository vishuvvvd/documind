export type LogLevel =
  | "trace"
  | "debug"
  | "info"
  | "warn"
  | "error"
  | "fatal";

export type LogContext = {
  requestId?: string;
  traceId?: string;
  spanId?: string;
  traceFlags?: number;
  route?: string;
};

export type ApiLogContext = LogContext & {
  method: string;
  route: string;
  status: number;
  durationMs: number;
};
