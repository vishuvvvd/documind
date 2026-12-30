import { z } from "zod";

export const createConversationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Conversation title is required")
    .max(500, "Conversation title must be 500 characters or fewer"),
});

export type CreateConversationFormValues = z.infer<
  typeof createConversationSchema
>;
