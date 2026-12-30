import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(1024, "Password is too long"),
});

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email address"),
  display_name: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(200, "Display name must be 200 characters or fewer"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(1024, "Password is too long"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
