export type ApiErrorDetails = Record<string, unknown> | unknown;

export type ApiErrorPayload = {
  code?: string;
  message?: string;
  request_id?: string | null;
  detail?: unknown;
  details?: unknown;
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly details?: ApiErrorDetails;

  constructor(
    message: string,
    options: {
      status: number;
      code: string;
      requestId?: string;
      details?: ApiErrorDetails;
      cause?: unknown;
    },
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.requestId = options.requestId;
    this.details = options.details;
  }
}

export class ApiNetworkError extends ApiError {
  constructor(cause: unknown) {
    super("Unable to reach the DocuMind API", {
      status: 0,
      code: "network_error",
      cause,
    });
    this.name = "ApiNetworkError";
  }
}

export class ApiTimeoutError extends ApiError {
  constructor(timeoutMs: number) {
    super(`The DocuMind API request timed out after ${timeoutMs}ms`, {
      status: 408,
      code: "timeout",
    });
    this.name = "ApiTimeoutError";
  }
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return Boolean(value && typeof value === "object");
}

export function parseApiErrorPayload(
  payload: unknown,
  status: number,
  responseRequestId?: string,
): ApiError {
  if (!isApiErrorPayload(payload)) {
    return new ApiError("The DocuMind API returned an unexpected error", {
      status,
      code: "unexpected_error",
      requestId: responseRequestId,
      details: payload,
    });
  }

  const code =
    typeof payload.code === "string" ? payload.code : "http_error";
  const message =
    typeof payload.message === "string"
      ? payload.message
      : "The DocuMind API request failed";
  const requestId =
    typeof payload.request_id === "string"
      ? payload.request_id
      : responseRequestId;
  const details =
    payload.details !== undefined ? payload.details : payload.detail;

  return new ApiError(message, {
    status,
    code,
    requestId,
    details,
  });
}
