import type { ReactNode } from "react";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ApiError } from "@/lib/api/errors";
import { apiEndpoints } from "@/lib/api/endpoints";
import { serverApiRequest } from "@/lib/api/server-client";
import { AppShell } from "@/components/app-shell";
import { SessionRecoveryGate } from "@/features/auth/components/session-recovery-gate";
import type { AuthResponse } from "@/types/api";

type ProtectedLayoutProps = {
  children: ReactNode;
};

async function ProtectedContent({
  children,
}: ProtectedLayoutProps) {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");

  let session: AuthResponse;
  try {
    const response = await serverApiRequest<AuthResponse, undefined>(
      apiEndpoints.auth.me,
      {
        headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
      },
    );
    session = response.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return <SessionRecoveryGate />;
    }
    if (error instanceof ApiError && error.status === 403) {
      redirect("/login?expired=1");
    }
    throw error;
  }
  return <AppShell user={session}>{children}</AppShell>;
}

export default function ProtectedLayout({ children }: ProtectedLayoutProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center">
          <p className="text-sm text-muted-foreground" role="status">
            Restoring your session...
          </p>
        </main>
      }
    >
      <ProtectedContent>{children}</ProtectedContent>
    </Suspense>
  );
}
