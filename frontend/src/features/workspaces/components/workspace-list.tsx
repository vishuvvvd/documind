"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CreateWorkspaceDialog } from "@/features/workspaces/components/create-workspace-dialog";
import { useWorkspaceList } from "@/features/workspaces/hooks";

const PAGE_SIZE = 20;

export function WorkspaceList() {
  const [offset, setOffset] = useState(0);
  const query = useWorkspaceList(offset, PAGE_SIZE);

  if (query.isLoading) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <LoadingState label="Loading workspaces" />
      </main>
    );
  }

  if (query.isError) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <ErrorState
          description="Workspace list could not be loaded."
          onRetry={() => void query.refetch()}
        />
      </main>
    );
  }

  if (!query.data) {
    return (
      <main className="mx-auto max-w-7xl px-page py-10">
        <LoadingState label="Loading workspaces" />
      </main>
    );
  }

  const page = query.data;
  const totalPages = Math.max(1, Math.ceil(page.total / page.limit));
  const currentPage = Math.floor(page.offset / page.limit) + 1;

  return (
    <main className="mx-auto max-w-7xl px-page py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Workspaces</p>
          <h1 className="mt-1 text-[length:var(--text-title)] font-semibold">
            Select a workspace
          </h1>
        </div>
        <CreateWorkspaceDialog />
      </div>

      {page.items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No workspaces yet"
            description="Create a workspace to organize documents and conversations."
            action={<CreateWorkspaceDialog />}
          />
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {page.items.map((workspace) => (
            <Link
              key={workspace.id}
              href={`/workspaces/${workspace.id}`}
              className="group"
            >
              <Card className="h-full transition-colors group-hover:border-primary/50">
                <CardHeader>
                  <CardDescription>Workspace</CardDescription>
                  <CardTitle>{workspace.name}</CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                  <Badge variant="outline">/{workspace.slug}</Badge>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {page.total > page.limit ? (
        <div className="mt-8 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={offset + PAGE_SIZE >= page.total}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
