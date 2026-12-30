import type { ReactNode } from "react";
import { AlertCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type DataTableColumn<TData> = {
  key: string;
  header: string;
  className?: string;
  render: (row: TData, index: number) => ReactNode;
};

type DataTableProps<TData> = {
  caption?: string;
  columns: DataTableColumn<TData>[];
  data: TData[];
  isLoading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  onRetry?: () => void;
};

export function DataTable<TData>({
  caption,
  columns,
  data,
  isLoading = false,
  error,
  emptyTitle = "No results",
  emptyDescription = "There is no data to display.",
  onRetry,
}: DataTableProps<TData>) {
  return (
    <Table>
      {caption ? <TableCaption>{caption}</TableCaption> : null}
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column.key} className={column.className}>
              {column.header}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          Array.from({ length: 5 }, (_, rowIndex) => (
            <TableRow key={`loading-${rowIndex}`}>
              {columns.map((column) => (
                <TableCell key={column.key}>
                  <Skeleton className="h-4 w-full max-w-40" />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : error ? (
          <TableRow>
            <TableCell colSpan={columns.length} className="h-40 text-center">
              <div className="flex flex-col items-center justify-center gap-3">
                <AlertCircleIcon className="size-5 text-destructive" />
                <p className="font-medium">{error}</p>
                {onRetry ? (
                  <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                    Try again
                  </Button>
                ) : null}
              </div>
            </TableCell>
          </TableRow>
        ) : data.length === 0 ? (
          <TableRow>
            <TableCell colSpan={columns.length} className="h-40 text-center">
              <div className="mx-auto max-w-sm">
                <p className="font-medium">{emptyTitle}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {emptyDescription}
                </p>
              </div>
            </TableCell>
          </TableRow>
        ) : (
          data.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {columns.map((column) => (
                <TableCell key={column.key} className={column.className}>
                  {column.render(row, rowIndex)}
                </TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
