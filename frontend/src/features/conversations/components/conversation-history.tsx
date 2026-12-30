"use client";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { DeleteConversationDialog } from "@/features/conversations/components/delete-conversation-dialog";
import {
  useConversation,
  useConversationMessages,
} from "@/features/conversations/hooks";

type ConversationHistoryProps = {
  workspaceId: string;
  conversationId: string;
};

export function ConversationHistory({
  workspaceId,
  conversationId,
}: ConversationHistoryProps) {
  const conversationQuery = useConversation(
    workspaceId,
    conversationId,
  );
  const messagesQuery = useConversationMessages(
    workspaceId,
    conversationId,
  );

  if (conversationQuery.isLoading || messagesQuery.isLoading) {
    return (
      <main className="flex-1 p-5 md:p-8">
        <LoadingState label="Loading conversation" />
      </main>
    );
  }

  if (conversationQuery.isError || messagesQuery.isError) {
    return (
      <main className="flex-1 p-5 md:p-8">
        <ErrorState
          description="The conversation or message history could not be loaded."
          onRetry={() => {
            void conversationQuery.refetch();
            void messagesQuery.refetch();
          }}
        />
      </main>
    );
  }

  const conversation = conversationQuery.data;
  const messages =
    messagesQuery.data?.pages.flatMap((page) => page.items) ?? [];

  if (!conversation) {
    return null;
  }

  return (
    <main className="min-w-0 flex-1 p-5 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Conversation</p>
          <h1 className="mt-1 break-words text-[length:var(--text-title)] font-semibold">
            {conversation.title}
          </h1>
        </div>
        <DeleteConversationDialog
          workspaceId={workspaceId}
          conversationId={conversationId}
          conversationTitle={conversation.title}
        />
      </div>

      <section className="mt-8" aria-label="Message history">
        {messages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            description="This conversation does not have message history."
          />
        ) : (
          <ol className="space-y-4">
            {messages.map((message) => (
              <li
                key={message.id}
                className={`max-w-3xl rounded-xl border p-4 ${
                  message.role === "assistant"
                    ? "bg-muted/40"
                    : "ml-auto bg-card"
                }`}
              >
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {message.role}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">
                  {message.content}
                </p>
              </li>
            ))}
          </ol>
        )}

        {messagesQuery.hasNextPage ? (
          <div className="mt-6 text-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={messagesQuery.isFetchingNextPage}
              onClick={() => void messagesQuery.fetchNextPage()}
            >
              {messagesQuery.isFetchingNextPage
                ? "Loading..."
                : "Load older messages"}
            </Button>
          </div>
        ) : null}
      </section>
    </main>
  );
}
