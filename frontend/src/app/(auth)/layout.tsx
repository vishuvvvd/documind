import type { ReactNode } from "react";

type AuthLayoutProps = {
  children: ReactNode;
};

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-7xl items-center justify-center px-page py-10">
        <section className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-border bg-card shadow-xl md:grid-cols-2">
          <div className="hidden min-h-[560px] flex-col justify-between bg-primary p-8 text-primary-foreground md:flex">
            <p className="text-sm font-semibold">DocuMind AI</p>
            <div>
              <p className="text-3xl font-semibold leading-tight">
                Your documents, ready to discuss.
              </p>
              <p className="mt-4 max-w-sm text-sm text-primary-foreground/80">
                Secure document intelligence for your workspace.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-center p-6 sm:p-10">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
