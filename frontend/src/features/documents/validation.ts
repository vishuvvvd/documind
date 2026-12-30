export const DOCUMENT_ACCEPT =
  ".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain";

export const DOCUMENT_MAX_BYTES = 25 * 1024 * 1024;

export type DocumentFileValidation =
  | { valid: true }
  | { valid: false; message: string };

export function validateDocumentFile(file: File): DocumentFileValidation {
  const extension = file.name.toLowerCase().split(".").pop();
  const allowedMimeTypes = new Set([
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "application/octet-stream",
  ]);

  if (!extension || !["pdf", "docx", "txt"].includes(extension)) {
    return {
      valid: false,
      message: "Unsupported file type. Use PDF, DOCX or TXT.",
    };
  }

  if (file.size === 0) {
    return { valid: false, message: "The selected file is empty." };
  }

  if (file.size > DOCUMENT_MAX_BYTES) {
    return {
      valid: false,
      message: "The file exceeds the 25 MiB upload limit.",
    };
  }

  if (!allowedMimeTypes.has(file.type.toLowerCase()) && file.type !== "") {
    return {
      valid: false,
      message: "Unsupported file MIME type.",
    };
  }

  return { valid: true };
}
