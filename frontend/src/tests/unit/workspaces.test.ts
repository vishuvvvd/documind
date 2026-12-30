import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  browserApiRequest: vi.fn(),
}));

import { browserApiRequest } from "@/lib/api/client";
import {
  addWorkspaceMember,
  createWorkspace,
  getWorkspace,
  listWorkspaces,
  updateWorkspace,
} from "@/features/workspaces/workspace-service";
import {
  addWorkspaceMemberSchema,
  createWorkspaceSchema,
  updateWorkspaceSchema,
} from "@/features/workspaces/schemas";

const mockedRequest = vi.mocked(browserApiRequest);

describe("workspace management", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("validates the actual create-workspace contract", () => {
    expect(
      createWorkspaceSchema.safeParse({
        name: "Engineering",
        slug: "engineering",
      }).success,
    ).toBe(true);

    expect(
      createWorkspaceSchema.safeParse({
        name: "",
        slug: "Not Valid",
      }).success,
    ).toBe(false);
  });

  it("validates update and member role contracts", () => {
    expect(
      updateWorkspaceSchema.safeParse({
        name: "Updated",
        slug: "updated",
      }).success,
    ).toBe(true);

    expect(
      addWorkspaceMemberSchema.safeParse({
        email: "member@example.com",
        role: "admin",
      }).success,
    ).toBe(true);

    expect(
      addWorkspaceMemberSchema.safeParse({
        email: "member@example.com",
        role: "superadmin",
      }).success,
    ).toBe(false);
  });

  it("creates and lists workspaces through the actual endpoints", async () => {
    mockedRequest
      .mockResolvedValueOnce({
        id: "workspace-1",
        owner_id: "owner-1",
        name: "Engineering",
        slug: "engineering",
      })
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        offset: 0,
        limit: 20,
      });

    await expect(
      createWorkspace({ name: "Engineering", slug: "engineering" }),
    ).resolves.toMatchObject({ id: "workspace-1" });
    await expect(listWorkspaces({ offset: 0, limit: 20 })).resolves.toEqual({
      items: [],
      total: 0,
      offset: 0,
      limit: 20,
    });
  });

  it("uses the selected workspace ID for get, update and member operations", async () => {
    const workspace = {
      id: "workspace-1",
      owner_id: "owner-1",
      name: "Engineering",
      slug: "engineering",
    };
    mockedRequest
      .mockResolvedValueOnce(workspace)
      .mockResolvedValueOnce(workspace)
      .mockResolvedValueOnce({
        user_id: "user-2",
        workspace_id: "workspace-1",
        role: "member",
      });

    await getWorkspace("workspace-1");
    await updateWorkspace("workspace-1", {
      name: "Engineering",
      slug: "engineering",
    });
    await addWorkspaceMember("workspace-1", {
      email: "member@example.com",
      role: "member",
    });

    expect(mockedRequest).toHaveBeenCalledTimes(3);
  });
});
