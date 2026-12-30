import { Suspense } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/features/auth/components/login-form";

type LoginPageProps = {
  searchParams: Promise<{ registered?: string; expired?: string }>;
};

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;

  return (
    <Card className="w-full border-0 shadow-none">
      <CardHeader className="px-0 pt-0">
        <CardTitle className="text-2xl">Sign in</CardTitle>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <LoginForm
          registered={params.registered === "1"}
          expired={params.expired === "1"}
        />
      </CardContent>
    </Card>
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <Card className="w-full border-0 shadow-none">
          <CardHeader className="px-0 pt-0">
            <CardTitle className="text-2xl">Sign in</CardTitle>
          </CardHeader>
          <CardContent className="px-0 pb-0">
            <p className="text-sm text-muted-foreground" role="status">
              Loading sign-in...
            </p>
          </CardContent>
        </Card>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
