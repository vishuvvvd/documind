"use client";

import { LogOutIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import { logoutUser } from "@/features/auth/auth-service";

export function LogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } catch (error) {
      // Cookie clearing is preserved even if the UI cannot receive a response.
      if (!(error instanceof ApiError) || error.status >= 500) {
        setIsLoggingOut(false);
        return;
      }
    }

    router.replace("/login");
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleLogout}
      disabled={isLoggingOut}
    >
      <LogOutIcon />
      {isLoggingOut ? "Signing out..." : "Sign out"}
    </Button>
  );
}
