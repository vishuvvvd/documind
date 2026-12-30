"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  ConversationPageResponse,
  ConversationResponse,
  CreateConversationRequest,
} from "@/types/api";
import type { ConversationMessagePage } from "@/features/conversations/types";
import {
  createConversation,
  deleteConversation,
  getConversation,
  listConversationMessages,
  listConversations,
} from "@/features/conversations/conversation-service";

export const conversationQueryKeys = {
  all: ["conversations"] as const,
  list: (workspaceId: string) =>
    ["conversations", "list", workspaceId] as const,
  detail: (workspaceId: string, conversationId: string) =>
    ["conversations", "detail", workspaceId, conversationId] as const,
  messages: (workspaceId: string, conversationId: string) =>
    ["conversations", "messages", workspaceId, conversationId] as const,
};

export function useConversationList(
  workspaceId: string,
  limit = 50,
) {
  return useInfiniteQuery<ConversationPageResponse>({
    queryKey: conversationQueryKeys.list(workspaceId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listConversations({
        workspace_id: workspaceId,
        offset: pageParam as number,
        limit,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.offset + lastPage.limit < lastPage.total
        ? lastPage.offset + lastPage.limit
        : undefined,
  });
}

export function useConversation(
  workspaceId: string,
  conversationId: string,
) {
  return useQuery<ConversationResponse>({
    queryKey: conversationQueryKeys.detail(workspaceId, conversationId),
    queryFn: () => getConversation(workspaceId, conversationId),
  });
}

export function useConversationMessages(
  workspaceId: string,
  conversationId: string,
) {
  return useInfiniteQuery<ConversationMessagePage>({
    queryKey: conversationQueryKeys.messages(workspaceId, conversationId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      listConversationMessages(workspaceId, conversationId, {
        offset: pageParam as number,
        limit: 100,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.offset + lastPage.limit < lastPage.total
        ? lastPage.offset + lastPage.limit
        : undefined,
  });
}

export function useCreateConversation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateConversationRequest) =>
      createConversation(request),
    onSuccess: async (conversation) => {
      queryClient.setQueryData(
        conversationQueryKeys.detail(
          workspaceId,
          conversation.id,
        ),
        conversation,
      );
      await queryClient.invalidateQueries({
        queryKey: conversationQueryKeys.list(workspaceId),
      });
    },
  });
}

export function useDeleteConversation(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (conversationId: string) =>
      deleteConversation(workspaceId, conversationId),
    onSuccess: async (_result, conversationId) => {
      queryClient.removeQueries({
        queryKey: conversationQueryKeys.detail(
          workspaceId,
          conversationId,
        ),
      });
      queryClient.removeQueries({
        queryKey: conversationQueryKeys.messages(
          workspaceId,
          conversationId,
        ),
      });
      await queryClient.invalidateQueries({
        queryKey: conversationQueryKeys.list(workspaceId),
      });
    },
  });
}
