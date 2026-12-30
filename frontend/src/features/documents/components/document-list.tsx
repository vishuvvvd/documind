"use client";

import Link from "next/link";
import { useState } from "react";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DocumentStatusBadge } from "@/features/documents/components/document-status-badge";
import { DocumentUploader } from "@/features/documents/components/document-uploader";
import { useDocumentList } from "@/features/documents/hooks";

type DocumentListProps = {
  workspaceId: string;
};

const PAGE_SIZE = 20;

export function DocumentList({ workspaceId }: DocumentListProps) {
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "all" | "pending" | "processing" | "ready" | "failed"
  >("all");
  const query = useDocumentList({
    workspace_id: workspaceId,
    status: status === "all" ? undefined : [status],
    search: search.trim() || undefined,
    offset,
    limit: PAGE_SIZE,
  });

  return (
    <main className="mx-auto max-w-7xl px-page py-10">
      <div>
        <p className="text-sm text-muted-foreground">Workspace documents</p>
        <h1 className="mt-1 text-[length:var(--text-title)] font-semibold">
          Documents
        </h1>
      </div>

      <div className="mt-6">
        <DocumentUploader workspaceId={workspaceId} />
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Input
          value={search}
          onChange={(event) => {
            setOffset(0);
            setSearch(event.target.value);
          }}
          aria-label="Search documents"
          placeholder="Search documents"
          className="sm:max-w-sm"
        />
        <Select
          value={status}
          onValueChange={(value) => {
            setOffset(0);
            setStatus(
              value as "all" | "pending" | "processing" | "ready" | "failed",
            );
          }}
        >
          <SelectTrigger className="sm:w-44" aria-label="Filter by status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="ready">Ready</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {query.isLoading ? (
        <div className="mt-6">
          <LoadingState label="Loading documents" />
        </div>
      ) : query.isError ? (
        <div className="mt-6">
          <ErrorState
            description="Documents could not be loaded."
            onRetry={() => void query.refetch()}
          />
        </div>
      ) : query.data && query.data.items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No documents"
            description="Upload a PDF, DOCX or TXT document to begin."
          />
        </div>
      ) : query.data ? (
        <>
          <div className="mt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.items.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell>
                      <Link
                        href={`/workspaces/${workspaceId}/documents/${document.id}`}
                        className="font-medium hover:underline"
                      >
                        {document.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <DocumentStatusBadge status={document.status} />
                    </TableCell>
                    <TableCell>
                      {Math.max(1, Math.round(document.size_bytes / 1024))} KB
                    </TableCell>
                    <TableCell>
                      {document.updated_at
                        ? new Date(document.updated_at).toLocaleString()
                        : "Not available"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {query.data.total > query.data.limit ? (
            <div className="mt-6 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {query.data.offset + 1}-
                {Math.min(
                  query.data.offset + query.data.limit,
                  query.data.total,
                )}{" "}
                of {query.data.total}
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
                  disabled={offset + PAGE_SIZE >= query.data.total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
