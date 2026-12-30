"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  DocumentPageResponse,
  DocumentResponse,
  DocumentStatusResponse,
} from "@/types/api";
import {
  deleteDocument,
  getDocument,
  getDocumentStatus,
  listDocuments,
  uploadDocument,
  type DocumentListQuery,
} from "@/features/documents/document-service";

export const documentQueryKeys = {
  all: ["documents"] as const,
  list: (query: DocumentListQuery) =>
    ["documents", "list", query] as const,
  detail: (workspaceId: string, documentId: string) =>
    ["documents", "detail", workspaceId, documentId] as const,
  status: (workspaceId: string, documentId: string) =>
    ["documents", "status", workspaceId, documentId] as const,
};

export function useDocumentList(query: DocumentListQuery) {
  return useQuery<DocumentPageResponse>({
    queryKey: documentQueryKeys.list(query),
    queryFn: () => listDocuments(query),
    refetchInterval: (result) =>
      result.state.data?.items.some(
        (document) =>
          document.status === "pending" ||
          document.status === "processing",
      )
        ? 2_000
        : false,
  });
}

export function useDocument(workspaceId: string, documentId: string) {
  return useQuery<DocumentResponse>({
    queryKey: documentQueryKeys.detail(workspaceId, documentId),
    queryFn: () => getDocument(workspaceId, documentId),
  });
}

export function useDocumentStatus(
  workspaceId: string,
  documentId: string,
) {
  return useQuery<DocumentStatusResponse>({
    queryKey: documentQueryKeys.status(workspaceId, documentId),
    queryFn: () => getDocumentStatus(workspaceId, documentId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "pending" || status === "processing"
        ? 2_000
        : false;
    },
  });
}

export function useUploadDocument(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      file: File;
      signal?: AbortSignal;
      onProgress?: (progress: number) => void;
    }) =>
      uploadDocument(workspaceId, variables.file, {
        signal: variables.signal,
        onProgress: variables.onProgress,
      }),
    onSuccess: async (document) => {
      queryClient.setQueryData(
        documentQueryKeys.detail(workspaceId, document.id),
        document,
      );
      await queryClient.invalidateQueries({
        queryKey: ["documents", "list"],
      });
    },
  });
}

export function useDeleteDocument(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (documentId: string) =>
      deleteDocument(workspaceId, documentId),
    onSuccess: async (_result, documentId) => {
      queryClient.removeQueries({
        queryKey: documentQueryKeys.detail(workspaceId, documentId),
      });
      queryClient.removeQueries({
        queryKey: documentQueryKeys.status(workspaceId, documentId),
      });
      await queryClient.invalidateQueries({
        queryKey: ["documents", "list"],
      });
    },
  });
}
