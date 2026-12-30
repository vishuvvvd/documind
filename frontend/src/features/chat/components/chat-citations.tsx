import Link from "next/link";

import type { CitationResponse } from "@/types/api";

type ChatCitationsProps = {
  workspaceId: string;
  citations: CitationResponse[];
};

export function ChatCitations({
  workspaceId,
  citations,
}: ChatCitationsProps) {
  if (citations.length === 0) {
    return null;
  }

  return (
    <section className="mt-4" aria-label="Sources">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Sources
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {citations.map((citation) => {
          const firstPage = citation.page_numbers[0];
          const href = firstPage
            ? `/workspaces/${workspaceId}/documents/${citation.document_id}?page=${firstPage}`
            : `/workspaces/${workspaceId}/documents/${citation.document_id}`;

          return (
            <li key={`${citation.document_id}-${citation.chunk_id}`}>
              <Link
                href={href}
                className="inline-flex min-h-8 items-center rounded-md border border-border px-2.5 text-xs font-medium hover:bg-muted"
              >
                [S{citation.source_number}]
                {citation.page_numbers.length > 0
                  ? ` · Page ${citation.page_numbers.join(", ")}`
                  : ""}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
