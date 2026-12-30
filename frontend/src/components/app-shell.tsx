"use client";

import {
  BriefcaseBusinessIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  MenuIcon,
  MessageSquareTextIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { logoutUser } from "@/features/auth/auth-service";
import { useWorkspaceList } from "@/features/workspaces/hooks";
import type { AuthResponse } from "@/types/api";

type AppShellProps = {
  user: AuthResponse;
  children: ReactNode;
};

export function AppShell({ user, children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const workspaceQuery = useWorkspaceList(0, 100);
  const workspaces = workspaceQuery.data?.items ?? [];

  const pathWorkspaceId =
    pathname.match(/^\/workspaces\/([^/]+)/)?.[1];
  const queryWorkspaceId = searchParams.get("workspace");
  const selectedWorkspaceId =
    pathWorkspaceId ??
    queryWorkspaceId ??
    workspaces[0]?.id ??
    "";

  function navigateForWorkspace(workspaceId: string) {
    const workspaceRoute = pathname.match(
      /^\/workspaces\/[^/]+(\/.*)?$/,
    );

    if (workspaceRoute) {
      const suffix = workspaceRoute[1] ?? "";
      router.push(`/workspaces/${workspaceId}${suffix}`);
      return;
    }

    if (pathname.startsWith("/dashboard")) {
      router.push(`/dashboard?workspace=${workspaceId}`);
      return;
    }

    router.push(`/workspaces/${workspaceId}`);
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  const navigation = [
    {
      label: "Dashboard",
      href: selectedWorkspaceId
        ? `/dashboard?workspace=${selectedWorkspaceId}`
        : "/dashboard",
      icon: LayoutDashboardIcon,
    },
    {
      label: "Workspaces",
      href: "/workspaces",
      icon: BriefcaseBusinessIcon,
    },
    {
      label: "Documents",
      href: selectedWorkspaceId
        ? `/workspaces/${selectedWorkspaceId}/documents`
        : "/workspaces",
      icon: FileTextIcon,
    },
    {
      label: "Conversations",
      href: selectedWorkspaceId
        ? `/workspaces/${selectedWorkspaceId}/conversations`
        : "/workspaces",
      icon: MessageSquareTextIcon,
    },
  ];

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-border px-4">
        <Link
          href="/dashboard"
          className="flex items-center gap-2 font-semibold"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            D
          </span>
          DocuMind
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="ml-auto md:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        >
          <XIcon />
        </Button>
      </div>

      <div className="px-3 py-4">
        {workspaces.length > 0 ? (
          <Select
            value={selectedWorkspaceId || undefined}
            onValueChange={navigateForWorkspace}
          >
            <SelectTrigger aria-label="Select workspace" className="w-full">
              <SelectValue placeholder="Select workspace" />
            </SelectTrigger>
            <SelectContent>
              {workspaces.map((workspace) => (
                <SelectItem key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => router.push("/workspaces")}
          >
            Create workspace
          </Button>
        )}
      </div>

      <nav className="flex-1 px-3" aria-label="Primary navigation">
        <ul className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.label === "Dashboard"
                ? pathname === "/dashboard"
                : item.label === "Workspaces"
                  ? pathname === "/workspaces"
                  : pathname.includes(
                      item.label === "Documents"
                        ? "/documents"
                        : "/conversations",
                    );

            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border p-3 text-xs text-muted-foreground">
        <p className="truncate">{user.email}</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-border bg-card md:block">
        {sidebar}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-border bg-card shadow-xl">
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border/70 bg-background/95 px-4 backdrop-blur md:px-6">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="mr-2 md:hidden"
            aria-label="Open navigation"
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen(true)}
          >
            <MenuIcon />
          </Button>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm">
                  {user.email}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem
                  disabled
                  className="flex-col items-start"
                >
                  <span className="font-medium">Signed in</span>
                  <span className="text-xs text-muted-foreground">
                    {user.email}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => void handleLogout()}
                  disabled={isLoggingOut}
                >
                  {isLoggingOut ? "Signing out..." : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
