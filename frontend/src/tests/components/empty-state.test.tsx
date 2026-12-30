// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { EmptyState } from "@/components/feedback/empty-state";

describe("EmptyState", () => {
  it("renders accessible empty content and an action", async () => {
    const onAction = vi.fn();
    const user = userEvent.setup();

    render(
      <EmptyState
        title="No documents"
        description="Upload a document to begin."
        action={<button type="button" onClick={onAction}>Upload</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "No documents" })).toBeTruthy();
    expect(screen.getByText("Upload a document to begin.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Upload" }));
    expect(onAction).toHaveBeenCalledOnce();
  });
});
