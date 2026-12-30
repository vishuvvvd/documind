import { browserApiRequest, browserApiUpload } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type {
  DocumentPageResponse,
  DocumentResponse,
  DocumentStatusResponse,
} from "@/types/api";

export type DocumentListQuery = {
  workspace_id: string;
  status?: ("pending" | "processing" | "ready" | "failed" | "deleted")[];
  search?: string;
  offset: number;
  limit: number;
};

export function listDocuments(
  query: DocumentListQuery,
): Promise<DocumentPageResponse> {
  return browserApiRequest<
    DocumentPageResponse,
    undefined,
    DocumentListQuery
  >(apiEndpoints.documents.list, { query });
}

export function getDocument(
  workspaceId: string,
  documentId: string,
): Promise<DocumentResponse> {
  return browserApiRequest<
    DocumentResponse,
    undefined,
    { workspace_id: string },
    { document_id: string }
  >(apiEndpoints.documents.get, {
    pathParams: { document_id: documentId },
    query: { workspace_id: workspaceId },
  });
}

export function getDocumentStatus(
  workspaceId: string,
  documentId: string,
): Promise<DocumentStatusResponse> {
  return browserApiRequest<
    DocumentStatusResponse,
    undefined,
    { workspace_id: string },
    { document_id: string }
  >(apiEndpoints.documents.status, {
    pathParams: { document_id: documentId },
    query: { workspace_id: workspaceId },
  });
}

export function deleteDocument(
  workspaceId: string,
  documentId: string,
): Promise<undefined> {
  return browserApiRequest<
    undefined,
    undefined,
    { workspace_id: string },
    { document_id: string }
  >(apiEndpoints.documents.delete, {
    pathParams: { document_id: documentId },
    query: { workspace_id: workspaceId },
  });
}

export function uploadDocument(
  workspaceId: string,
  file: File,
  options: {
    signal?: AbortSignal;
    onProgress?: (progress: number) => void;
  } = {},
): Promise<DocumentResponse> {
  const form = new FormData();
  form.set("workspace_id", workspaceId);
  form.set("file", file, file.name);

  return browserApiUpload<DocumentResponse>(form, options);
}
