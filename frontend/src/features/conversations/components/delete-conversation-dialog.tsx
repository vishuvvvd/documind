"use client";

import { TrashIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/errors";
import { useDeleteConversation } from "@/features/conversations/hooks";

type DeleteConversationDialogProps = {
  workspaceId: string;
  conversationId: string;
  conversationTitle: string;
};

export function DeleteConversationDialog({
  workspaceId,
  conversationId,
  conversationTitle,
}: DeleteConversationDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const deleteConversation = useDeleteConversation(workspaceId);

  async function handleDelete() {
    setErrorMessage(null);
    try {
      await deleteConversation.mutateAsync(conversationId);
      setOpen(false);
      router.replace(`/workspaces/${workspaceId}/conversations`);
    } catch (error) {
      setErrorMessage(
        error instanceof ApiError
          ? error.message
          : "Unable to delete the conversation.",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <TrashIcon />
          Delete
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete conversation?</DialogTitle>
          <DialogDescription>
            {conversationTitle} and its message history will be removed.
            Only workspace owners and admins can delete conversations.
          </DialogDescription>
        </DialogHeader>
        {errorMessage ? (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={deleteConversation.isPending}
            onClick={() => void handleDelete()}
          >
            {deleteConversation.isPending ? "Deleting..." : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
