"use client";

import { useQuery } from "@tanstack/react-query";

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
import { getCurrentUser } from "@/features/auth/auth-service";
import { AddMemberDialog } from "@/features/workspaces/components/add-member-dialog";
import { UpdateWorkspaceDialog } from "@/features/workspaces/components/update-workspace-dialog";
import { useWorkspace } from "@/features/workspaces/hooks";

type WorkspaceDetailsProps = {
  workspaceId: string;
};

export function WorkspaceDetails({ workspaceId }: WorkspaceDetailsProps) {
  const workspaceQuery = useWorkspace(workspaceId);
  const currentUserQuery = useQuery({
    queryKey: ["auth", "current-user"],
    queryFn: getCurrentUser,
  });

  if (workspaceQuery.isLoading) {
    return (
      <main className="mx-auto max-w-5xl px-page py-10">
        <LoadingState label="Loading workspace" />
      </main>
    );
  }

  if (workspaceQuery.isError) {
    return (
      <main className="mx-auto max-w-5xl px-page py-10">
        <ErrorState
          description="The workspace could not be loaded or you do not have access."
          onRetry={() => void workspaceQuery.refetch()}
        />
      </main>
    );
  }

  if (!workspaceQuery.data) {
    return (
      <main className="mx-auto max-w-5xl px-page py-10">
        <LoadingState label="Loading workspace" />
      </main>
    );
  }

  const workspace = workspaceQuery.data;
  const isOwner =
    currentUserQuery.data?.user_id === workspace.owner_id;

  return (
    <main className="mx-auto max-w-5xl px-page py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Workspace</p>
          <h1 className="mt-1 text-[length:var(--text-title)] font-semibold">
            {workspace.name}
          </h1>
        </div>
        {isOwner ? (
          <div className="flex gap-2">
            <UpdateWorkspaceDialog workspace={workspace} />
            <AddMemberDialog workspaceId={workspace.id} isOwner />
          </div>
        ) : null}
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardDescription>Workspace details</CardDescription>
          <CardTitle>{workspace.slug}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Workspace ID</p>
            <p className="mt-1 font-mono text-sm">{workspace.id}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Owner ID</p>
            <p className="mt-1 font-mono text-sm">{workspace.owner_id}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Access</p>
            <Badge variant="outline">
              {isOwner ? "Owner" : "Member"}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
