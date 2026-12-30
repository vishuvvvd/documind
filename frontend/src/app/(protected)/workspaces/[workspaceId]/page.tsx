import { Suspense } from "react";

import { WorkspaceDetails } from "@/features/workspaces/components/workspace-details";

type WorkspaceDetailsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default function WorkspaceDetailsPage({
  params,
}: WorkspaceDetailsPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Loading workspace...
          </p>
        </main>
      }
    >
      <WorkspaceContent params={params} />
    </Suspense>
  );
}

async function WorkspaceContent({ params }: WorkspaceDetailsPageProps) {
  const { workspaceId } = await params;
  return <WorkspaceDetails workspaceId={workspaceId} />;
}
