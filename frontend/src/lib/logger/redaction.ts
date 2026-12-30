const SENSITIVE_FIELD_NAMES = new Set([
  "cookie",
  "setcookie",
  "authorization",
  "proxyauthorization",
  "password",
  "passwd",
  "accesstoken",
  "refreshtoken",
  "idtoken",
  "csrftoken",
  "xcsrftoken",
  "apikey",
  "secret",
  "clientsecret",
]);

const REDACTED_FIELD_NAMES = new Set([
  "document",
  "documentcontent",
  "documentbody",
  "llmprompt",
  "prompt",
  "rawprompt",
  "llmresponse",
  "rawresponse",
  "completion",
]);

function normalizeFieldName(fieldName: string): string {
  return fieldName.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function shouldRedactField(fieldName: string): boolean {
  const normalized = normalizeFieldName(fieldName);

  if (SENSITIVE_FIELD_NAMES.has(normalized) || REDACTED_FIELD_NAMES.has(normalized)) {
    return true;
  }

  return (
    normalized.includes("accesstoken") ||
    normalized.includes("refreshtoken") ||
    normalized.includes("apikey") ||
    normalized.includes("csrftoken") ||
    normalized.includes("authorization") ||
    normalized.includes("documentcontent") ||
    normalized.includes("llmprompt") ||
    normalized.includes("llmresponse") ||
    normalized.endsWith("prompt") ||
    normalized.endsWith("password")
  );
}

export function redactSensitiveData(
  value: unknown,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null) {
    return value;
  }

  if (
    typeof value === "boolean" ||
    typeof value === "undefined" ||
    typeof value === "number"
  ) {
    return value;
  }

  if (typeof value === "bigint") {
    return value.toString();
  }

  if (typeof value === "string") {
    const result = value
      .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
      .replace(
        /((?:password|passwd|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|csrf[_ -]?token)\s*[=:]\s*)[^\s,&]+/gi,
        "$1[REDACTED]",
      );
    return result;
  }

  if (value instanceof Error) {
    const errorWithDigest = value as Error & { digest?: string };
    return {
      name: value.name,
      message: redactSensitiveData(value.message) as string,
      ...(errorWithDigest.digest ? { digest: errorWithDigest.digest } : {}),
      ...(value.stack ? { stack: redactSensitiveData(value.stack) as string } : {}),
    };
  }

  if (typeof value !== "object") {
    return "[UNSUPPORTED]";
  }

  if (seen.has(value)) {
    return "[CIRCULAR]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, seen));
  }

  const result: Record<string, unknown> = {};

  for (const [key, nestedValue] of Object.entries(value)) {
    result[key] = shouldRedactField(key)
      ? "[REDACTED]"
      : redactSensitiveData(nestedValue, seen);
  }

  return result;
}
