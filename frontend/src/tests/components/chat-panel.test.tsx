// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { replace, mutateAsync } = vi.hoisted(() => ({
  replace: vi.fn(),
  mutateAsync: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/features/conversations/hooks", () => ({
  useConversation: () => ({
    data: { title: "Policy review" },
  }),
  useConversationMessages: () => ({
    data: { pages: [] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useDeleteConversation: () => ({
    mutateAsync,
    isPending: false,
  }),
}));

vi.mock("@/features/documents/hooks", () => ({
  useDocumentList: () => ({
    data: { items: [] },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

import { ChatPanel } from "@/features/chat/components/chat-panel";

describe("active conversation controls", () => {
  beforeEach(() => {
    replace.mockReset();
    mutateAsync.mockReset().mockResolvedValue(undefined);
  });

  it("deletes the active conversation and returns to its workspace list", async () => {
    const user = userEvent.setup();
    render(
      <ChatPanel
        workspaceId="workspace-1"
        conversationId="conversation-1"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      screen.getByText(
        "Policy review and its message history will be removed. Only workspace owners and admins can delete conversations.",
      ),
    ).toBeTruthy();

    const deleteButtons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(deleteButtons[deleteButtons.length - 1]!);

    expect(mutateAsync).toHaveBeenCalledWith("conversation-1");
    expect(replace).toHaveBeenCalledWith(
      "/workspaces/workspace-1/conversations",
    );
  });
});
