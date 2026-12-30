import { Suspense } from "react";

import { ChatPanel } from "@/features/chat/components/chat-panel";
import { ConversationShell } from "@/features/conversations/components/conversation-shell";

type ConversationPageProps = {
  params: Promise<{
    workspaceId: string;
    conversationId: string;
  }>;
};

export default function ConversationPage({
  params,
}: ConversationPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Loading conversation...
          </p>
        </main>
      }
    >
      <ConversationContent params={params} />
    </Suspense>
  );
}

async function ConversationContent({
  params,
}: ConversationPageProps) {
  const { workspaceId, conversationId } = await params;

  return (
    <ConversationShell
      workspaceId={workspaceId}
      selectedConversationId={conversationId}
    >
      <ChatPanel
        workspaceId={workspaceId}
        conversationId={conversationId}
      />
    </ConversationShell>
  );
}
