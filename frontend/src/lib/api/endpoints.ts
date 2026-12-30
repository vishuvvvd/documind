import type {
  AddWorkspaceMemberRequest,
  AuthResponse,
  ChatRequest,
  ChatResponse,
  ConversationPageResponse,
  ConversationResponse,
  CreateConversationRequest,
  CreateWorkspaceRequest,
  DocumentPageResponse,
  DocumentResponse,
  DocumentStatusResponse,
  DocumentUploadRequest,
  LoginRequest,
  RegisterRequest,
  UpdateMeRequest,
  UpdateWorkspaceRequest,
  UserResponse,
  WorkspaceMemberResponse,
  WorkspacePageResponse,
  WorkspaceResponse,
} from "@/types/api";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ApiEndpoint<
  TRequest = undefined,
  TResponse = unknown,
  TPathParams = never,
  TQuery = never,
> = {
  readonly method: HttpMethod;
  readonly path: string;
  readonly requestType?: TRequest;
  readonly responseType?: TResponse;
  readonly pathParamsType?: TPathParams;
  readonly queryType?: TQuery;
};

export type WorkspaceIdParams = { workspace_id: string };
export type DocumentIdParams = { document_id: string };
export type ConversationIdParams = { conversation_id: string };

export const apiEndpoints = {
  health: {
    method: "GET",
    path: "/api/v1/health",
  },
  ready: {
    method: "GET",
    path: "/api/v1/ready",
  },
  auth: {
    register: {
      method: "POST",
      path: "/api/v1/auth/register",
    } satisfies ApiEndpoint<RegisterRequest, AuthResponse>,
    login: {
      method: "POST",
      path: "/api/v1/auth/login",
    } satisfies ApiEndpoint<LoginRequest, AuthResponse>,
    refresh: {
      method: "POST",
      path: "/api/v1/auth/refresh",
    } satisfies ApiEndpoint<undefined, AuthResponse>,
    logout: {
      method: "POST",
      path: "/api/v1/auth/logout",
    } satisfies ApiEndpoint<undefined, { status: string }>,
    me: {
      method: "GET",
      path: "/api/v1/auth/me",
    } satisfies ApiEndpoint<undefined, AuthResponse>,
  },
  users: {
    me: {
      get: {
        method: "GET",
        path: "/api/v1/users/me",
      } satisfies ApiEndpoint<undefined, UserResponse>,
      patch: {
        method: "PATCH",
        path: "/api/v1/users/me",
      } satisfies ApiEndpoint<UpdateMeRequest, UserResponse>,
    },
  },
  workspaces: {
    create: {
      method: "POST",
      path: "/api/v1/workspaces",
    } satisfies ApiEndpoint<CreateWorkspaceRequest, WorkspaceResponse>,
    list: {
      method: "GET",
      path: "/api/v1/workspaces",
    } satisfies ApiEndpoint<
      undefined,
      WorkspacePageResponse,
      never,
      { offset?: number; limit?: number }
    >,
    get: {
      method: "GET",
      path: "/api/v1/workspaces/{workspace_id}",
    } satisfies ApiEndpoint<
      undefined,
      WorkspaceResponse,
      { workspace_id: string }
    >,
    update: {
      method: "PATCH",
      path: "/api/v1/workspaces/{workspace_id}",
    } satisfies ApiEndpoint<
      UpdateWorkspaceRequest,
      WorkspaceResponse,
      { workspace_id: string }
    >,
    addMember: {
      method: "POST",
      path: "/api/v1/workspaces/{workspace_id}/members",
    } satisfies ApiEndpoint<
      AddWorkspaceMemberRequest,
      WorkspaceMemberResponse,
      { workspace_id: string }
    >,
  },
  documents: {
    upload: {
      method: "POST",
      path: "/api/v1/documents",
    } satisfies ApiEndpoint<DocumentUploadRequest, DocumentResponse>,
    list: {
      method: "GET",
      path: "/api/v1/documents",
    } satisfies ApiEndpoint<
      undefined,
      DocumentPageResponse,
      never,
      {
        workspace_id: string;
        status?: (
          | "pending"
          | "processing"
          | "ready"
          | "failed"
          | "deleted"
        )[];
        search?: string;
        offset?: number;
        limit?: number;
      }
    >,
    get: {
      method: "GET",
      path: "/api/v1/documents/{document_id}",
    } satisfies ApiEndpoint<
      undefined,
      DocumentResponse,
      DocumentIdParams,
      { workspace_id: string }
    >,
    delete: {
      method: "DELETE",
      path: "/api/v1/documents/{document_id}",
    } satisfies ApiEndpoint<
      undefined,
      undefined,
      DocumentIdParams,
      { workspace_id: string }
    >,
    status: {
      method: "GET",
      path: "/api/v1/documents/{document_id}/status",
    } satisfies ApiEndpoint<
      undefined,
      DocumentStatusResponse,
      DocumentIdParams,
      { workspace_id: string }
    >,
  },
  chat: {
    completion: {
      method: "POST",
      path: "/api/v1/chat/completions",
    } satisfies ApiEndpoint<ChatRequest, ChatResponse>,
    stream: {
      method: "POST",
      path: "/api/v1/chat/stream",
    } satisfies ApiEndpoint<ChatRequest, unknown>,
  },
  conversations: {
    create: {
      method: "POST",
      path: "/api/v1/conversations",
    } satisfies ApiEndpoint<
      CreateConversationRequest,
      ConversationResponse
    >,
    list: {
      method: "GET",
      path: "/api/v1/conversations",
    } satisfies ApiEndpoint<
      undefined,
      ConversationPageResponse,
      never,
      { workspace_id: string; offset?: number; limit?: number }
    >,
    get: {
      method: "GET",
      path: "/api/v1/conversations/{conversation_id}",
    } satisfies ApiEndpoint<
      undefined,
      ConversationResponse,
      ConversationIdParams,
      { workspace_id: string }
    >,
    delete: {
      method: "DELETE",
      path: "/api/v1/conversations/{conversation_id}",
    } satisfies ApiEndpoint<
      undefined,
      undefined,
      ConversationIdParams,
      { workspace_id: string }
    >,
    messages: {
      method: "GET",
      path: "/api/v1/conversations/{conversation_id}/messages",
    } satisfies ApiEndpoint<
      undefined,
      unknown,
      ConversationIdParams,
      { workspace_id: string; offset?: number; limit?: number }
    >,
  },
} as const;

export function buildApiPath(
  template: string,
  params: Readonly<Record<string, string>>,
): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (!value) {
      throw new Error(`Missing required API path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

export function buildApiQuery(
  query: Readonly<Record<string, string | number | boolean | readonly string[] | null | undefined>>,
): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined) {
      continue;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
    } else {
      search.set(key, String(value));
    }
  }

  const result = search.toString();
  return result ? `?${result}` : "";
}

export function isApprovedApiPath(pathname: string): boolean {
  const collectPaths = (value: unknown): string[] => {
    if (!value || typeof value !== "object") {
      return [];
    }

    if ("path" in value && typeof value.path === "string") {
      return [value.path];
    }

    return Object.values(value).flatMap((nested) => collectPaths(nested));
  };

  return collectPaths(apiEndpoints).some((template) => {
    const pattern = new RegExp(`^${template.replace(/\{[^}]+\}/g, "[^/]+")}$`);
    return pattern.test(pathname);
  });
}

export function isApprovedApiMethod(
  pathname: string,
  method: HttpMethod,
): boolean {
  const collectEndpoints = (value: unknown): ApiEndpoint[] => {
    if (!value || typeof value !== "object") {
      return [];
    }

    if (
      "path" in value &&
      typeof value.path === "string" &&
      "method" in value &&
      typeof value.method === "string"
    ) {
      switch (value.method) {
        case "GET":
        case "POST":
        case "PUT":
        case "PATCH":
        case "DELETE":
          return [{ method: value.method, path: value.path }];
        default:
          return [];
      }
    }

    return Object.values(value).flatMap((nested) =>
      collectEndpoints(nested),
    );
  };

  return collectEndpoints(apiEndpoints).some((endpoint) => {
    if (endpoint.method !== method) {
      return false;
    }
    const pattern = new RegExp(
      `^${endpoint.path.replace(/\{[^}]+\}/g, "[^/]+")}$`,
    );
    return pattern.test(pathname);
  });
}
