import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/client", () => ({
  browserApiRequest: vi.fn(),
}));

import { browserApiRequest } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshSession,
  restoreSession,
} from "@/features/auth/auth-service";

const mockedRequest = vi.mocked(browserApiRequest);

describe("authentication service", () => {
  beforeEach(() => {
    mockedRequest.mockReset();
  });

  it("logs in with the actual login contract", async () => {
    mockedRequest.mockResolvedValueOnce({
      user_id: "user-1",
      email: "user@example.com",
    });

    await expect(
      loginUser({
        email: "user@example.com",
        password: "long-enough-password",
      }),
    ).resolves.toEqual({
      user_id: "user-1",
      email: "user@example.com",
    });
  });

  it("retrieves the current user from /auth/me", async () => {
    mockedRequest.mockResolvedValueOnce({
      user_id: "user-1",
      email: "user@example.com",
    });

    await expect(getCurrentUser()).resolves.toEqual({
      user_id: "user-1",
      email: "user@example.com",
    });
  });

  it("surfaces a failed session restoration without attempting a second refresh", async () => {
    mockedRequest.mockRejectedValueOnce(
      new ApiError("Authentication required", {
        status: 401,
        code: "unauthorized",
      }),
    );

    await expect(restoreSession()).rejects.toMatchObject({ status: 401 });
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });

  it("logs out through the confirmed logout endpoint", async () => {
    mockedRequest.mockResolvedValueOnce({ status: "logged_out" });

    await expect(logoutUser()).resolves.toEqual({ status: "logged_out" });
  });

  it("deduplicates concurrent refresh calls", async () => {
    const refreshed = {
      user_id: "user-1",
      email: "user@example.com",
    };
    mockedRequest.mockResolvedValue(refreshed);

    await expect(Promise.all([refreshSession(), refreshSession()])).resolves.toEqual([
      refreshed,
      refreshed,
    ]);
    expect(mockedRequest).toHaveBeenCalledTimes(1);
  });
});
