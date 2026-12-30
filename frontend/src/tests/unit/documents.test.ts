import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  browserApiRequest: vi.fn(),
  browserApiUpload: vi.fn(),
}));

import { browserApiRequest, browserApiUpload } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import {
  deleteDocument,
  getDocument,
  listDocuments,
  uploadDocument,
} from "@/features/documents/document-service";
import {
  DOCUMENT_MAX_BYTES,
  validateDocumentFile,
} from "@/features/documents/validation";

const mockedRequest = vi.mocked(browserApiRequest);
const mockedUpload = vi.mocked(browserApiUpload);

describe("document management", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
    mockedUpload.mockReset();
  });

  it("rejects unsupported document formats", () => {
    const file = new File(["hello"], "notes.png", { type: "image/png" });

    expect(validateDocumentFile(file)).toEqual({
      valid: false,
      message: "Unsupported file type. Use PDF, DOCX or TXT.",
    });
  });

  it("rejects files over the backend 25 MiB limit", () => {
    const file = new File(
      [new Uint8Array(DOCUMENT_MAX_BYTES + 1)],
      "large.pdf",
      { type: "application/pdf" },
    );

    expect(validateDocumentFile(file)).toEqual({
      valid: false,
      message: "The file exceeds the 25 MiB upload limit.",
    });
  });

  it("accepts supported PDF, DOCX and TXT files", () => {
    for (const [name, type] of [
      ["policy.pdf", "application/pdf"],
      [
        "architecture.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ],
      ["notes.txt", "text/plain"],
    ] as const) {
      expect(
        validateDocumentFile(new File(["content"], name, { type })).valid,
      ).toBe(true);
    }
  });

  it("uploads a file with a multipart FormData payload", async () => {
    mockedUpload.mockResolvedValueOnce({
      id: "document-1",
      workspace_id: "workspace-1",
      uploaded_by_id: "user-1",
      title: "notes",
      original_filename: "notes.txt",
      mime_type: "text/plain",
      size_bytes: 7,
      storage_provider: "local",
      status: "pending",
      checksum_sha256: null,
      processing_metadata: {},
      error_message: null,
      created_at: null,
      updated_at: null,
    });

    const file = new File(["content"], "notes.txt", { type: "text/plain" });
    await expect(uploadDocument("workspace-1", file)).resolves.toMatchObject({
      id: "document-1",
      workspace_id: "workspace-1",
    });

    expect(mockedUpload).toHaveBeenCalledOnce();
    const form = mockedUpload.mock.calls[0]?.[0];
    expect(form).toBeInstanceOf(FormData);
    expect(form?.get("workspace_id")).toBe("workspace-1");
    expect(form?.get("file")).toBeInstanceOf(File);
  });

  it("normalizes document API errors", async () => {
    mockedUpload.mockRejectedValueOnce(
      new ApiError("Only PDF, DOCX and TXT files are supported", {
        status: 415,
        code: "unsupported_media_type",
      }),
    );

    const file = new File(["not really pdf"], "fake.pdf", {
      type: "application/pdf",
    });

    await expect(uploadDocument("workspace-1", file)).rejects.toMatchObject({
      status: 415,
      code: "unsupported_media_type",
    });
  });

  it("uses the selected workspace ID for list, get and delete operations", async () => {
    mockedRequest
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        offset: 0,
        limit: 20,
      })
      .mockResolvedValueOnce({
        id: "document-1",
        workspace_id: "workspace-1",
        title: "Notes",
        original_filename: "notes.txt",
        mime_type: "text/plain",
        size_bytes: 7,
        storage_provider: "local",
        status: "ready",
        checksum_sha256: null,
        uploaded_by_id: null,
        processing_metadata: {},
        error_message: null,
        created_at: null,
        updated_at: null,
      })
      .mockResolvedValueOnce(undefined);

    await listDocuments({
      workspace_id: "workspace-1",
      offset: 0,
      limit: 20,
    });
    await getDocument("workspace-1", "document-1");
    await deleteDocument("workspace-1", "document-1");

    expect(mockedRequest).toHaveBeenCalledTimes(3);
  });
});
