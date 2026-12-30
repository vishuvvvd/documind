"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api/errors";
import {
  loginUser,
  restoreSession,
} from "@/features/auth/auth-service";
import {
  loginSchema,
  type LoginFormValues,
} from "@/features/auth/schemas";

type LoginFormProps = {
  registered?: boolean;
  expired?: boolean;
};

export function LoginForm({ registered = false, expired = false }: LoginFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    let active = true;

    restoreSession()
      .then(() => {
        if (active) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        // No valid session is expected on the public login page.
      })
      .finally(() => {
        if (active) {
          setIsRestoring(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function onSubmit(values: LoginFormValues) {
    setServerError(null);

    try {
      await loginUser(values);
      router.replace("/dashboard");
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
        if (error.status === 401) {
          form.setError("password", {
            type: "server",
            message: "Email or password is incorrect",
          });
        }
      } else {
        setServerError("Unable to connect to the server. Try again.");
      }
    }
  }

  return (
    <div className="w-full max-w-md">
      {registered ? (
        <p className="mb-4 rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm">
          Registration complete. Sign in to continue.
        </p>
      ) : null}
      {expired ? (
        <p className="mb-4 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm">
          Your session expired. Sign in again.
        </p>
      ) : null}
      {isRestoring ? (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          Checking your session...
        </p>
      ) : null}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-5"
          noValidate
        >
          {serverError ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {serverError}
            </p>
          ) : null}

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    type="password"
                    autoComplete="current-password"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="w-full"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        New to DocuMind?{" "}
        <Link className="font-medium text-primary hover:underline" href="/register">
          Create an account
        </Link>
      </p>
    </div>
  );
}
