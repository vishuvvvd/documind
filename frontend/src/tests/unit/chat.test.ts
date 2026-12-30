import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  browserApiRequest: vi.fn(),
}));

import { browserApiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { createChatCompletion } from "@/features/chat/chat-service";

const mockedRequest = vi.mocked(browserApiRequest);

describe("chat completion", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("sends the actual chat request fields", async () => {
    mockedRequest.mockResolvedValueOnce({
      conversation_id: "conversation-1",
      answer: "The policy requires review.",
      citations: [
        {
          source_number: 1,
          document_id: "document-1",
          chunk_id: "chunk-1",
          page_numbers: [3],
          score: 0.91,
        },
      ],
      provider: "configured-provider",
      model: "configured-model",
      usage: { input_tokens: 100, output_tokens: 20, total_tokens: 120 },
    });

    await expect(
      createChatCompletion({
        workspace_id: "workspace-1",
        conversation_id: "conversation-1",
        question: "What does the policy require?",
        document_ids: ["document-1"],
      }),
    ).resolves.toMatchObject({
      conversation_id: "conversation-1",
      citations: [
        expect.objectContaining({
          document_id: "document-1",
          page_numbers: [3],
        }),
      ],
    });
  });

  it("does not fabricate citations", async () => {
    mockedRequest.mockResolvedValueOnce({
      conversation_id: "conversation-1",
      answer: "Insufficient context.",
      citations: [],
      provider: "none",
      model: "none",
      usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 },
    });

    const response = await createChatCompletion({
      workspace_id: "workspace-1",
      conversation_id: "conversation-1",
      question: "What does the document say?",
      document_ids: [],
    });

    expect(response.citations).toEqual([]);
  });

  it("preserves API errors for the chat UI", async () => {
    mockedRequest.mockRejectedValueOnce(
      new ApiError("Invalid request", {
        status: 422,
        code: "validation_error",
      }),
    );

    await expect(
      createChatCompletion({
        workspace_id: "workspace-1",
        conversation_id: "conversation-1",
        question: "",
        document_ids: [],
      }),
    ).rejects.toMatchObject({
      status: 422,
      code: "validation_error",
    });
  });
});
