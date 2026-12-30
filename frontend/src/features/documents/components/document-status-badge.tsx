import { Badge } from "@/components/ui/badge";
import { normalizeDocumentStatus } from "@/features/documents/status";

type DocumentStatusBadgeProps = {
  status: string;
};

export function DocumentStatusBadge({
  status,
}: DocumentStatusBadgeProps) {
  const normalized = normalizeDocumentStatus(status);
  const variant =
    normalized === "ready"
      ? "secondary"
      : normalized === "failed"
        ? "destructive"
        : "outline";

  return (
    <Badge variant={variant} className="capitalize">
      {normalized}
    </Badge>
  );
}
