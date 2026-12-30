import { describe, expect, it } from "vitest";

import {
  apiEndpoints,
  buildApiPath,
  buildApiQuery,
  isApprovedApiPath,
} from "../../lib/api/endpoints";
import {
  ApiNetworkError,
  ApiTimeoutError,
  parseApiErrorPayload,
} from "../../lib/api/errors";

describe("API contract helpers", () => {
  it("builds typed path parameters and query strings", () => {
    expect(
      buildApiPath(apiEndpoints.documents.status.path, {
        document_id: "document with spaces",
      }),
    ).toBe("/api/v1/documents/document%20with%20spaces/status");

    expect(
      buildApiQuery({
        workspace_id: "workspace-1",
        status: ["ready", "failed"],
        limit: 50,
      }),
    ).toBe("?workspace_id=workspace-1&status=ready&status=failed&limit=50");
  });

  it("approves only paths derived from the live endpoint registry", () => {
    expect(isApprovedApiPath("/api/v1/health")).toBe(true);
    expect(isApprovedApiPath("/api/v1/workspaces/workspace-1")).toBe(true);
    expect(isApprovedApiPath("/api/v1/not-a-backend-route")).toBe(false);
  });

  it("normalizes backend application errors", () => {
    const error = parseApiErrorPayload(
      {
        code: "forbidden",
        message: "Access forbidden",
        request_id: "request-123",
        details: { role: "viewer" },
      },
      403,
    );

    expect(error.status).toBe(403);
    expect(error.code).toBe("forbidden");
    expect(error.message).toBe("Access forbidden");
    expect(error.requestId).toBe("request-123");
  });

  it("provides network and timeout error types", () => {
    expect(new ApiNetworkError(new Error("offline")).code).toBe("network_error");
    expect(new ApiTimeoutError(5000).status).toBe(408);
  });
});
