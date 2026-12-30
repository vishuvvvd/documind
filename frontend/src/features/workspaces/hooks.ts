"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type {
  AddWorkspaceMemberRequest,
  CreateWorkspaceRequest,
  UpdateWorkspaceRequest,
  WorkspacePageResponse,
  WorkspaceResponse,
} from "@/types/api";
import {
  addWorkspaceMember,
  createWorkspace,
  getWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "@/features/workspaces/workspace-service";

export const workspaceQueryKeys = {
  all: ["workspaces"] as const,
  list: (offset: number, limit: number) =>
    ["workspaces", "list", { offset, limit }] as const,
  detail: (workspaceId: string) =>
    ["workspaces", "detail", workspaceId] as const,
};

export function useWorkspaceList(offset: number, limit: number) {
  return useQuery<WorkspacePageResponse>({
    queryKey: workspaceQueryKeys.list(offset, limit),
    queryFn: () => listWorkspaces({ offset, limit }),
  });
}

export function useWorkspace(workspaceId: string) {
  return useQuery<WorkspaceResponse>({
    queryKey: workspaceQueryKeys.detail(workspaceId),
    queryFn: () => getWorkspace(workspaceId),
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: CreateWorkspaceRequest) =>
      createWorkspace(request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.all,
      });
    },
  });
}

export function useUpdateWorkspace(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: UpdateWorkspaceRequest) =>
      updateWorkspace(workspaceId, request),
    onSuccess: async (workspace) => {
      queryClient.setQueryData(
        workspaceQueryKeys.detail(workspaceId),
        workspace,
      );
      await queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.all,
      });
    },
  });
}

export function useAddWorkspaceMember(workspaceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: AddWorkspaceMemberRequest) =>
      addWorkspaceMember(workspaceId, request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: workspaceQueryKeys.detail(workspaceId),
      });
    },
  });
}
