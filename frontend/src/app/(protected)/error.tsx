"use client";

import { AlertCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ProtectedError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-page">
      <section
        role="alert"
        className="max-w-md rounded-xl border border-destructive/20 bg-destructive/5 p-6 text-center"
      >
        <AlertCircleIcon className="mx-auto size-6 text-destructive" />
        <h1 className="mt-3 font-semibold">Application content failed to load</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The request could not be completed. Try the view again.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-4"
          onClick={reset}
        >
          Try again
        </Button>
      </section>
    </main>
  );
}
