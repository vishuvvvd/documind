import type { ReactNode } from "react";

import { ConversationSidebar } from "@/features/conversations/components/conversation-sidebar";

type ConversationShellProps = {
  workspaceId: string;
  selectedConversationId?: string;
  children: ReactNode;
};

export function ConversationShell({
  workspaceId,
  selectedConversationId,
  children,
}: ConversationShellProps) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col md:flex-row">
      <ConversationSidebar
        workspaceId={workspaceId}
        selectedConversationId={selectedConversationId}
      />
      {children}
    </div>
  );
}
