"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { registerUser } from "@/features/auth/auth-service";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/features/auth/schemas";

function getValidationErrors(details: unknown): Array<{
  field: "email" | "display_name" | "password";
  message: string;
}> {
  if (!details || typeof details !== "object" || !("errors" in details)) {
    return [];
  }

  const errors = details.errors;
  if (!Array.isArray(errors)) {
    return [];
  }

  const result: Array<{
    field: "email" | "display_name" | "password";
    message: string;
  }> = [];

  for (const validation of errors) {
    if (!validation || typeof validation !== "object") {
      continue;
    }

    if (!("loc" in validation) || !("msg" in validation)) {
      continue;
    }

    const loc = validation.loc;
    const msg = validation.msg;
    if (!Array.isArray(loc) || typeof msg !== "string") {
      continue;
    }

    const field = loc.at(-1);
    if (
      field === "email" ||
      field === "display_name" ||
      field === "password"
    ) {
      result.push({ field, message: msg });
    }
  }

  return result;
}

export function RegisterForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      display_name: "",
      password: "",
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setServerError(null);

    try {
      await registerUser(values);
      router.replace("/login?registered=1");
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);

        if (error.status === 422) {
          for (const validation of getValidationErrors(error.details)) {
            form.setError(validation.field, {
              type: "server",
              message: validation.message,
            });
          }
        }
      } else {
        setServerError("Unable to connect to the server. Try again.");
      }
    }
  }

  return (
    <div className="w-full max-w-md">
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
            name="display_name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Display name</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    autoComplete="name"
                    placeholder="Your name"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                    autoComplete="new-password"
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
            {form.formState.isSubmitting ? "Creating account..." : "Create account"}
          </Button>
        </form>
      </Form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link className="font-medium text-primary hover:underline" href="/login">
          Sign in
        </Link>
      </p>
    </div>
  );
}
