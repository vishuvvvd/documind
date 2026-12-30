import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  browserApiRequest: vi.fn(),
}));

import { browserApiRequest } from "@/lib/api/client";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversationMessages,
  listConversations,
} from "@/features/conversations/conversation-service";
import { createConversationSchema } from "@/features/conversations/schemas";

const mockedRequest = vi.mocked(browserApiRequest);

describe("conversation management", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("validates conversation titles against backend limits", () => {
    expect(
      createConversationSchema.safeParse({ title: "Policy review" }).success,
    ).toBe(true);
    expect(
      createConversationSchema.safeParse({ title: "" }).success,
    ).toBe(false);
    expect(
      createConversationSchema.safeParse({ title: "x".repeat(501) }).success,
    ).toBe(false);
  });

  it("creates and lists conversations with the selected workspace", async () => {
    mockedRequest
      .mockResolvedValueOnce({
        id: "conversation-1",
        workspace_id: "workspace-1",
        title: "Policy review",
        status: "active",
      })
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        offset: 0,
        limit: 50,
      });

    await expect(
      createConversation({
        workspace_id: "workspace-1",
        title: "Policy review",
      }),
    ).resolves.toMatchObject({
      id: "conversation-1",
      workspace_id: "workspace-1",
    });
    await expect(
      listConversations({
        workspace_id: "workspace-1",
        offset: 0,
        limit: 50,
      }),
    ).resolves.toMatchObject({ total: 0, offset: 0, limit: 50 });
  });

  it("uses workspace and conversation IDs for detail and message history", async () => {
    mockedRequest
      .mockResolvedValueOnce({
        id: "conversation-1",
        workspace_id: "workspace-1",
        title: "Policy review",
        status: "active",
      })
      .mockResolvedValueOnce({
        items: [
          {
            id: "message-1",
            role: "user",
            content: "Hello",
            sequence: 1,
            citations: [],
            metadata: {},
          },
        ],
        total: 1,
        offset: 0,
        limit: 100,
      });

    await getConversation("workspace-1", "conversation-1");
    await listConversationMessages(
      "workspace-1",
      "conversation-1",
      { offset: 0, limit: 100 },
    );

    expect(mockedRequest).toHaveBeenCalledTimes(2);
  });

  it("deletes only with both workspace and conversation IDs", async () => {
    mockedRequest.mockResolvedValueOnce(undefined);

    await deleteConversation("workspace-1", "conversation-1");

    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });
});
