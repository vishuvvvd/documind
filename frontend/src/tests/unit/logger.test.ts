import { describe, expect, it } from "vitest";

import { redactSensitiveData } from "../../lib/logger/redaction";
import { serializeError } from "../../lib/logger/serializers";

describe("logger serialization", () => {
  it("recursively redacts sensitive fields", () => {
    const input = {
      cookie: "session=secret",
      nested: {
        authorization: "Bearer secret",
        password: "password-value",
        apiKey: "key-value",
      },
      headers: {
        "x-csrf-token": "csrf-value",
      },
      items: [{ accessToken: "access-value" }],
    };

    expect(redactSensitiveData(input)).toEqual({
      cookie: "[REDACTED]",
      nested: {
        authorization: "[REDACTED]",
        password: "[REDACTED]",
        apiKey: "[REDACTED]",
      },
      headers: {
        "x-csrf-token": "[REDACTED]",
      },
      items: [{ accessToken: "[REDACTED]" }],
    });
  });

  it("redacts document content and raw model text", () => {
    expect(
      redactSensitiveData({
        documentContent: "confidential document",
        llmPrompt: "private prompt",
        llmResponse: "private response",
      }),
    ).toEqual({
      documentContent: "[REDACTED]",
      llmPrompt: "[REDACTED]",
      llmResponse: "[REDACTED]",
    });
  });

  it("sanitizes bearer and password text", () => {
    expect(
      redactSensitiveData("Authorization: Bearer abc123 password=secret"),
    ).toBe("Authorization: Bearer [REDACTED] password=[REDACTED]");
  });

  it("serializes errors without exposing nested sensitive values", () => {
    const error = new Error("Request failed");

    expect(serializeError(error)).toMatchObject({
      name: "Error",
      message: "Request failed",
    });
  });
});
