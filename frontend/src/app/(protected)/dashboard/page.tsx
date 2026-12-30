import { DashboardPageContent } from "@/features/dashboard/components/dashboard-page-content";

type DashboardPageProps = {
  searchParams: Promise<{ workspace?: string }>;
};

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const params = await searchParams;
  return (
    <DashboardPageContent
      requestedWorkspaceId={params.workspace ?? null}
    />
  );
}
