import { browserApiRequest } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type { ChatRequest, ChatResponse } from "@/types/api";

export function createChatCompletion(
  request: ChatRequest,
): Promise<ChatResponse> {
  return browserApiRequest<ChatResponse, ChatRequest>(
    apiEndpoints.chat.completion,
    { body: request },
  );
}
