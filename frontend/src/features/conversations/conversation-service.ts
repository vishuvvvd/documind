import { browserApiRequest } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type {
  ConversationPageResponse,
  ConversationResponse,
  CreateConversationRequest,
} from "@/types/api";
import type { ConversationMessagePage } from "@/features/conversations/types";

export type ConversationListQuery = {
  workspace_id: string;
  offset: number;
  limit: number;
};

export type ConversationMessageQuery = {
  workspace_id: string;
  offset: number;
  limit: number;
};

export function listConversations(
  query: ConversationListQuery,
): Promise<ConversationPageResponse> {
  return browserApiRequest<
    ConversationPageResponse,
    undefined,
    ConversationListQuery
  >(apiEndpoints.conversations.list, { query });
}

export function createConversation(
  request: CreateConversationRequest,
): Promise<ConversationResponse> {
  return browserApiRequest<
    ConversationResponse,
    CreateConversationRequest
  >(apiEndpoints.conversations.create, { body: request });
}

export function getConversation(
  workspaceId: string,
  conversationId: string,
): Promise<ConversationResponse> {
  return browserApiRequest<
    ConversationResponse,
    undefined,
    { workspace_id: string },
    { conversation_id: string }
  >(apiEndpoints.conversations.get, {
    pathParams: { conversation_id: conversationId },
    query: { workspace_id: workspaceId },
  });
}

export function listConversationMessages(
  workspaceId: string,
  conversationId: string,
  query: Omit<ConversationMessageQuery, "workspace_id">,
): Promise<ConversationMessagePage> {
  return browserApiRequest<
    ConversationMessagePage,
    undefined,
    ConversationMessageQuery,
    { conversation_id: string }
  >(apiEndpoints.conversations.messages, {
    pathParams: { conversation_id: conversationId },
    query: {
      workspace_id: workspaceId,
      offset: query.offset,
      limit: query.limit,
    },
  });
}

export function deleteConversation(
  workspaceId: string,
  conversationId: string,
): Promise<undefined> {
  return browserApiRequest<
    undefined,
    undefined,
    { workspace_id: string },
    { conversation_id: string }
  >(apiEndpoints.conversations.delete, {
    pathParams: { conversation_id: conversationId },
    query: { workspace_id: workspaceId },
  });
}
