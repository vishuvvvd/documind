import { browserApiRequest } from "@/lib/api/client";
import { apiEndpoints } from "@/lib/api/endpoints";
import type {
  AddWorkspaceMemberRequest,
  CreateWorkspaceRequest,
  UpdateWorkspaceRequest,
  WorkspaceMemberResponse,
  WorkspacePageResponse,
  WorkspaceResponse,
} from "@/types/api";

type WorkspaceListQuery = {
  offset: number;
  limit: number;
};

export function listWorkspaces(
  query: WorkspaceListQuery,
): Promise<WorkspacePageResponse> {
  return browserApiRequest<
    WorkspacePageResponse,
    undefined,
    WorkspaceListQuery
  >(apiEndpoints.workspaces.list, { query });
}

export function createWorkspace(
  request: CreateWorkspaceRequest,
): Promise<WorkspaceResponse> {
  return browserApiRequest<WorkspaceResponse, CreateWorkspaceRequest>(
    apiEndpoints.workspaces.create,
    { body: request },
  );
}

export function getWorkspace(
  workspaceId: string,
): Promise<WorkspaceResponse> {
  return browserApiRequest<
    WorkspaceResponse,
    undefined,
    Record<string, never>,
    { workspace_id: string }
  >(apiEndpoints.workspaces.get, {
    pathParams: { workspace_id: workspaceId },
  });
}

export function updateWorkspace(
  workspaceId: string,
  request: UpdateWorkspaceRequest,
): Promise<WorkspaceResponse> {
  return browserApiRequest<
    WorkspaceResponse,
    UpdateWorkspaceRequest,
    Record<string, never>,
    { workspace_id: string }
  >(apiEndpoints.workspaces.update, {
    pathParams: { workspace_id: workspaceId },
    body: request,
  });
}

export function addWorkspaceMember(
  workspaceId: string,
  request: AddWorkspaceMemberRequest,
): Promise<WorkspaceMemberResponse> {
  return browserApiRequest<
    WorkspaceMemberResponse,
    AddWorkspaceMemberRequest,
    Record<string, never>,
    { workspace_id: string }
  >(apiEndpoints.workspaces.addMember, {
    pathParams: { workspace_id: workspaceId },
    body: request,
  });
}
