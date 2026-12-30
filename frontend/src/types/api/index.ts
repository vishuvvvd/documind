export type { components, operations, paths, webhooks } from "./openapi";
import type { components } from "./openapi";

export type AddWorkspaceMemberRequest =
  components["schemas"]["AddWorkspaceMemberRequest"];
export type AuthResponse = components["schemas"]["AuthResponse"];
export type ChatRequest = components["schemas"]["ChatRequest"];
export type ChatResponse = components["schemas"]["ChatResponse"];
export type CitationResponse = components["schemas"]["CitationResponse"];
export type ConversationPageResponse =
  components["schemas"]["ConversationPageResponse"];
export type ConversationResponse =
  components["schemas"]["ConversationResponse"];
export type CreateConversationRequest =
  components["schemas"]["CreateConversationRequest"];
export type CreateWorkspaceRequest =
  components["schemas"]["CreateWorkspaceRequest"];
export type DocumentPageResponse =
  components["schemas"]["DocumentPageResponse"];
export type DocumentResponse = components["schemas"]["DocumentResponse"];
export type DocumentStatusResponse =
  components["schemas"]["DocumentStatusResponse"];
export type HTTPValidationError =
  components["schemas"]["HTTPValidationError"];
export type LoginRequest = components["schemas"]["LoginRequest"];
export type RegisterRequest = components["schemas"]["RegisterRequest"];
export type UpdateMeRequest = components["schemas"]["UpdateMeRequest"];
export type UpdateWorkspaceRequest =
  components["schemas"]["UpdateWorkspaceRequest"];
export type UserResponse = components["schemas"]["UserResponse"];
export type ValidationError = components["schemas"]["ValidationError"];
export type WorkspaceMemberResponse =
  components["schemas"]["WorkspaceMemberResponse"];
export type WorkspacePageResponse =
  components["schemas"]["WorkspacePageResponse"];
export type WorkspaceResponse = components["schemas"]["WorkspaceResponse"];

export type DocumentUploadRequest = Omit<
  components["schemas"]["Body_upload_document_api_v1_documents_post"],
  "file"
> & {
  file: Blob;
};
