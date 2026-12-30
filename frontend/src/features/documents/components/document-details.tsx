"use client";

import { TrashIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/errors";
import { DocumentStatusBadge } from "@/features/documents/components/document-status-badge";
import { DocumentUploader } from "@/features/documents/components/document-uploader";
import {
  useDeleteDocument,
  useDocument,
  useDocumentStatus,
} from "@/features/documents/hooks";

type DocumentDetailsProps = {
  workspaceId: string;
  documentId: string;
};

export function DocumentDetails({
  workspaceId,
  documentId,
}: DocumentDetailsProps) {
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const documentQuery = useDocument(workspaceId, documentId);
  const statusQuery = useDocumentStatus(workspaceId, documentId);
  const deleteDocument = useDeleteDocument(workspaceId);

  if (documentQuery.isLoading) {
    return (
      <main className="mx-auto max-w-5xl px-page py-10">
        <LoadingState label="Loading document" />
      </main>
    );
  }

  if (documentQuery.isError) {
    return (
      <main className="mx-auto max-w-5xl px-page py-10">
        <ErrorState
          description="The document could not be loaded or you do not have access."
          onRetry={() => void documentQuery.refetch()}
        />
      </main>
    );
  }

  if (!documentQuery.data) {
    return null;
  }

  const document = documentQuery.data;
  const status = statusQuery.data?.status ?? document.status;

  async function handleDelete() {
    setDeleteError(null);
    try {
      await deleteDocument.mutateAsync(documentId);
      toast.success("Document deleted");
      setDeleteOpen(false);
      router.replace(`/workspaces/${workspaceId}/documents`);
    } catch (error) {
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : "The document could not be deleted.",
      );
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-page py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Document</p>
          <h1 className="mt-1 break-words text-[length:var(--text-title)] font-semibold">
            {document.title}
          </h1>
        </div>
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogTrigger asChild>
            <Button type="button" variant="destructive" size="sm">
              <TrashIcon />
              Delete
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete document?</DialogTitle>
              <DialogDescription>
                This permanently removes the document and its indexed vectors.
              </DialogDescription>
            </DialogHeader>
            {deleteError ? (
              <p role="alert" className="text-sm text-destructive">
                {deleteError}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteDocument.isPending}
                onClick={() => void handleDelete()}
              >
                {deleteDocument.isPending ? "Deleting..." : "Delete document"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="mt-8">
        <CardHeader>
          <CardDescription>Processing status</CardDescription>
          <CardTitle>
            <DocumentStatusBadge status={status} />
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-muted-foreground">Original filename</p>
            <p className="mt-1 break-words text-sm">
              {document.original_filename}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Size</p>
            <p className="mt-1 text-sm">
              {Math.max(1, Math.round(document.size_bytes / 1024))} KB
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">MIME type</p>
            <p className="mt-1 text-sm">{document.mime_type}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Updated</p>
            <p className="mt-1 text-sm">
              {document.updated_at
                ? new Date(document.updated_at).toLocaleString()
                : "Not available"}
            </p>
          </div>
          {statusQuery.data?.error_message || document.error_message ? (
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Processing error</p>
              <p
                role="alert"
                className="mt-1 text-sm text-destructive"
              >
                {statusQuery.data?.error_message || document.error_message}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {status === "failed" ? (
        <section className="mt-6">
          <h2 className="font-semibold">Re-upload document</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            The backend does not support retrying the failed document itself.
            Upload a corrected copy as a new document.
          </p>
          <div className="mt-4">
            <DocumentUploader workspaceId={workspaceId} />
          </div>
        </section>
      ) : null}
    </main>
  );
}
