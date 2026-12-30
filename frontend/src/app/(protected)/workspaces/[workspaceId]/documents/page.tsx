import { Suspense } from "react";

import { DocumentList } from "@/features/documents/components/document-list";

type DocumentsPageProps = {
  params: Promise<{ workspaceId: string }>;
};

export default function DocumentsPage({
  params,
}: DocumentsPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Loading documents...
          </p>
        </main>
      }
    >
      <DocumentsContent params={params} />
    </Suspense>
  );
}

async function DocumentsContent({ params }: DocumentsPageProps) {
  const { workspaceId } = await params;
  return <DocumentList workspaceId={workspaceId} />;
}
