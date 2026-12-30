"use client";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { DashboardOverview } from "@/features/dashboard/components/dashboard-overview";
import { useWorkspaceList } from "@/features/workspaces/hooks";

type DashboardPageContentProps = {
  requestedWorkspaceId: string | null;
};

export function DashboardPageContent({
  requestedWorkspaceId,
}: DashboardPageContentProps) {
  const workspacesQuery = useWorkspaceList(0, 100);

  if (workspacesQuery.isLoading) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <LoadingState label="Loading workspace" />
      </main>
    );
  }

  if (workspacesQuery.isError) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <ErrorState
          description="Workspace information could not be loaded."
          onRetry={() => void workspacesQuery.refetch()}
        />
      </main>
    );
  }

  const workspaceItems = workspacesQuery.data?.items ?? [];
  const workspace =
    workspaceItems.find(
      (item) => item.id === requestedWorkspaceId,
    ) ?? workspaceItems[0];

  return (
    <DashboardOverview
      workspaceId={workspace?.id ?? null}
      workspaceName={workspace?.name ?? null}
    />
  );
}
