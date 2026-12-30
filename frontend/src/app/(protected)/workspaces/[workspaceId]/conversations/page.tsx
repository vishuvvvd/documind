import { Suspense } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ConversationShell } from "@/features/conversations/components/conversation-shell";

type ConversationsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default function ConversationsPage({
  params,
}: ConversationsPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Loading conversations...
          </p>
        </main>
      }
    >
      <ConversationsContent params={params} />
    </Suspense>
  );
}

async function ConversationsContent({
  params,
}: ConversationsPageProps) {
  const { workspaceId } = await params;

  return (
    <ConversationShell workspaceId={workspaceId}>
      <main className="flex-1 p-5 md:p-8">
        <EmptyState
          title="Select a conversation"
          description="Choose a conversation from the sidebar or create a new one."
        />
      </main>
    </ConversationShell>
  );
}
