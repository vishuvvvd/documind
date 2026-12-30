import type { DocumentResponse } from "@/types/api";

export type DocumentStatus =
  | "pending"
  | "processing"
  | "ready"
  | "failed"
  | "deleted";

export function normalizeDocumentStatus(
  status: DocumentResponse["status"],
): DocumentStatus {
  if (
    status === "pending" ||
    status === "processing" ||
    status === "ready" ||
    status === "failed" ||
    status === "deleted"
  ) {
    return status;
  }
  return "pending";
}
