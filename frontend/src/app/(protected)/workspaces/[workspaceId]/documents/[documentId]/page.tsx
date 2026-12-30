import { Suspense } from "react";

import { DocumentDetails } from "@/features/documents/components/document-details";

type DocumentDetailsPageProps = {
  params: Promise<{
    workspaceId: string;
    documentId: string;
  }>;
};

export default function DocumentDetailsPage({
  params,
}: DocumentDetailsPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Loading document...
          </p>
        </main>
      }
    >
      <DocumentDetailsContent params={params} />
    </Suspense>
  );
}

async function DocumentDetailsContent({
  params,
}: DocumentDetailsPageProps) {
  const { workspaceId, documentId } = await params;

  return (
    <DocumentDetails
      workspaceId={workspaceId}
      documentId={documentId}
    />
  );
}
