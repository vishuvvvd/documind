"use client";

import Link from "next/link";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useConversationList } from "@/features/conversations/hooks";
import { useDocumentList } from "@/features/documents/hooks";

type DashboardOverviewProps = {
  workspaceId: string | null;
  workspaceName: string | null;
};

export function DashboardOverview({
  workspaceId,
  workspaceName,
}: DashboardOverviewProps) {
  if (!workspaceId) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <h1 className="text-[length:var(--text-title)] font-semibold">
          Dashboard
        </h1>
        <div className="mt-8">
          <EmptyState
            title="No workspace selected"
            description="Create or join a workspace to see documents and conversations."
            action={
              <Link
                href="/workspaces"
                className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
              >
                Open workspaces
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  return (
    <DashboardWorkspaceContent
      workspaceId={workspaceId}
      workspaceName={workspaceName}
    />
  );
}

function DashboardWorkspaceContent({
  workspaceId,
  workspaceName,
}: {
  workspaceId: string;
  workspaceName: string | null;
}) {
  const recentDocuments = useDocumentList({
    workspace_id: workspaceId,
    offset: 0,
    limit: 5,
  });
  const recentConversations = useConversationList(workspaceId, 5);

  const pending = useDocumentList({
    workspace_id: workspaceId,
    status: ["pending"],
    offset: 0,
    limit: 1,
  });
  const processing = useDocumentList({
    workspace_id: workspaceId,
    status: ["processing"],
    offset: 0,
    limit: 1,
  });
  const ready = useDocumentList({
    workspace_id: workspaceId,
    status: ["ready"],
    offset: 0,
    limit: 1,
  });
  const failed = useDocumentList({
    workspace_id: workspaceId,
    status: ["failed"],
    offset: 0,
    limit: 1,
  });

  const summaryError =
    pending.isError ||
    processing.isError ||
    ready.isError ||
    failed.isError;
  const summaryLoading =
    pending.isLoading ||
    processing.isLoading ||
    ready.isLoading ||
    failed.isLoading;

  return (
    <main className="mx-auto max-w-7xl px-page py-8 md:py-10">
      <div>
        <p className="text-sm text-muted-foreground">
          {workspaceName ?? "Workspace"}
        </p>
        <h1 className="mt-1 text-[length:var(--text-title)] font-semibold">
          Dashboard
        </h1>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Document processing summary">
        {summaryLoading ? (
          Array.from({ length: 4 }, (_, index) => (
            <Card key={index}>
              <CardHeader>
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16" />
              </CardContent>
            </Card>
          ))
        ) : summaryError ? (
          <Card className="sm:col-span-2 xl:col-span-4">
            <CardHeader>
              <CardTitle>Processing summary unavailable</CardTitle>
              <CardDescription>
                Document status totals could not be loaded.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          [
            ["Ready", ready.data?.total ?? 0],
            ["Processing", processing.data?.total ?? 0],
            ["Pending", pending.data?.total ?? 0],
            ["Failed", failed.data?.total ?? 0],
          ].map(([label, count]) => (
            <Card key={String(label)}>
              <CardHeader>
                <CardDescription>{String(label)}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold">{String(count)}</p>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent documents</CardTitle>
              <CardDescription>Latest workspace documents</CardDescription>
            </div>
            <Link
              href={`/workspaces/${workspaceId}/documents`}
              className="text-sm font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentDocuments.isLoading ? (
              <LoadingState label="Loading recent documents" />
            ) : recentDocuments.isError ? (
              <ErrorState
                description="Recent documents could not be loaded."
                onRetry={() => void recentDocuments.refetch()}
              />
            ) : recentDocuments.data?.items.length === 0 ? (
              <EmptyState
                title="No documents"
                description="Upload a document to build this workspace."
                action={
                  <Link
                    href={`/workspaces/${workspaceId}/documents`}
                    className="text-sm font-medium text-primary hover:underline"
                  >
                    Upload document
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentDocuments.data?.items.map((document) => (
                  <li key={document.id} className="py-3">
                    <Link
                      href={`/workspaces/${workspaceId}/documents/${document.id}`}
                      className="flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {document.title}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {document.original_filename}
                        </p>
                      </div>
                      <Badge
                        variant={
                          document.status === "ready"
                            ? "secondary"
                            : document.status === "failed"
                              ? "destructive"
                              : "outline"
                        }
                        className="capitalize"
                      >
                        {document.status}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Recent conversations</CardTitle>
              <CardDescription>Latest workspace chats</CardDescription>
            </div>
            <Link
              href={`/workspaces/${workspaceId}/conversations`}
              className="text-sm font-medium text-primary hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {recentConversations.isLoading ? (
              <LoadingState label="Loading recent conversations" />
            ) : recentConversations.isError ? (
              <ErrorState
                description="Recent conversations could not be loaded."
                onRetry={() => void recentConversations.refetch()}
              />
            ) : (
              (() => {
                const conversations =
                  recentConversations.data?.pages.flatMap(
                    (page) => page.items,
                  ) ?? [];
                return conversations.length === 0 ? (
                  <EmptyState
                    title="No conversations"
                    description="Create a conversation to ask questions."
                    action={
                      <Link
                        href={`/workspaces/${workspaceId}/conversations`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        Create conversation
                      </Link>
                    }
                  />
                ) : (
                  <ul className="divide-y divide-border">
                    {conversations.map((conversation) => (
                      <li key={conversation.id} className="py-3">
                        <Link
                          href={`/workspaces/${workspaceId}/conversations/${conversation.id}`}
                          className="block"
                        >
                          <p className="truncate text-sm font-medium">
                            {conversation.title}
                          </p>
                          <p className="mt-1 text-xs capitalize text-muted-foreground">
                            {conversation.status}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                );
              })()
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
