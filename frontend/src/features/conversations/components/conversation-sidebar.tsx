"use client";

import Link from "next/link";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Button } from "@/components/ui/button";
import { CreateConversationDialog } from "@/features/conversations/components/create-conversation-dialog";
import { useConversationList } from "@/features/conversations/hooks";

type ConversationSidebarProps = {
  workspaceId: string;
  selectedConversationId?: string;
};

export function ConversationSidebar({
  workspaceId,
  selectedConversationId,
}: ConversationSidebarProps) {
  const query = useConversationList(workspaceId);
  const conversations =
    query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <aside
      className="border-b border-border bg-muted/20 p-4 md:min-h-[calc(100vh-4rem)] md:w-72 md:border-r md:border-b-0"
      aria-label="Conversations"
    >
      <CreateConversationDialog workspaceId={workspaceId} />

      {query.isLoading ? (
        <div className="mt-4">
          <LoadingState label="Loading conversations" />
        </div>
      ) : query.isError ? (
        <div className="mt-4">
          <ErrorState
            description="Conversations could not be loaded."
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : conversations.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No conversations"
            description="Create a conversation to start asking questions."
          />
        </div>
      ) : (
        <nav className="mt-4" aria-label="Conversation list">
          <ul className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible">
            {conversations.map((conversation) => {
              const selected =
                conversation.id === selectedConversationId;
              return (
                <li key={conversation.id} className="min-w-48 md:min-w-0">
                  <Link
                    href={`/workspaces/${workspaceId}/conversations/${conversation.id}`}
                    aria-current={selected ? "page" : undefined}
                    className={`block rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                      selected
                        ? "border-primary/40 bg-primary/10 font-medium"
                        : "border-transparent hover:border-border hover:bg-muted"
                    }`}
                  >
                    {conversation.title}
                  </Link>
                </li>
              );
            })}
          </ul>

          {query.hasNextPage ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-3 w-full"
              disabled={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              {query.isFetchingNextPage ? "Loading..." : "Load more"}
            </Button>
          ) : null}
        </nav>
      )}
    </aside>
  );
}
