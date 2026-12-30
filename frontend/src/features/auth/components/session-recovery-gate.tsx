"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ErrorState } from "@/components/feedback/error-state";
import { ApiError } from "@/lib/api/errors";
import { restoreSession } from "@/features/auth/auth-service";

export function SessionRecoveryGate() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;

    restoreSession()
      .then(() => {
        if (active) {
          router.refresh();
        }
      })
      .catch((sessionError: unknown) => {
        if (active) {
          setError(sessionError);
        }
      });

    return () => {
      active = false;
    };
  }, [attempt, router]);

  useEffect(() => {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
    ) {
      router.replace("/login?expired=1");
    }
  }, [error, router]);

  if (
    error instanceof ApiError &&
    (error.status === 401 || error.status === 403)
  ) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground" role="status">
          Your session expired. Returning to sign in...
        </p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center px-6">
        <ErrorState
          title="Session recovery failed"
          description="We couldn't restore your session. Check your connection and try again."
          onRetry={() => {
            setError(null);
            setAttempt((current) => current + 1);
          }}
        />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center">
      <p className="text-sm text-muted-foreground" role="status">
        Restoring your session...
      </p>
    </main>
  );
}
