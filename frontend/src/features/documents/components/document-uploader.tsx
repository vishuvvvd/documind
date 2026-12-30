"use client";

import { UploadIcon, XIcon } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { useUploadDocument } from "@/features/documents/hooks";
import {
  DOCUMENT_ACCEPT,
  validateDocumentFile,
} from "@/features/documents/validation";

type DocumentUploaderProps = {
  workspaceId: string;
};

export function DocumentUploader({ workspaceId }: DocumentUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [controller, setController] = useState<AbortController | null>(null);
  const upload = useUploadDocument(workspaceId);

  async function uploadFile(file: File) {
    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      setValidationError(validation.message);
      return;
    }

    setValidationError(null);
    setProgress(0);
    const abortController = new AbortController();
    setController(abortController);

    try {
      await upload.mutateAsync({
        file,
        signal: abortController.signal,
        onProgress: setProgress,
      });
      setProgress(100);
      toast.success(`${file.name} uploaded`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        toast.info("Upload cancelled");
      } else {
        setValidationError(
          error instanceof ApiError
            ? error.message
            : "The document could not be uploaded.",
        );
      }
    } finally {
      setController(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files.item(0);
    if (file) {
      void uploadFile(file);
    }
  }

  return (
    <section
      className="rounded-xl border border-dashed border-border p-5"
      aria-label="Document upload"
    >
      <div
        className="flex min-h-40 flex-col items-center justify-center text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
      >
        <UploadIcon className="size-6 text-muted-foreground" />
        <p className="mt-3 font-medium">Drop a PDF, DOCX or TXT file</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Maximum size: 25 MiB
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={() => inputRef.current?.click()}
          disabled={upload.isPending}
        >
          Choose file
        </Button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={DOCUMENT_ACCEPT}
          onChange={(event) => {
            const file = event.target.files?.item(0);
            if (file) {
              void uploadFile(file);
            }
            event.target.value = "";
          }}
        />
      </div>

      {upload.isPending ? (
        <div className="mt-4" aria-live="polite">
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">{progress}% uploaded</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => controller?.abort()}
            >
              <XIcon />
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {validationError ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {validationError}
        </p>
      ) : null}
    </section>
  );
}
