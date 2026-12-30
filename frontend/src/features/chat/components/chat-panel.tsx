"use client";

import { SendIcon } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";

import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { LoadingState } from "@/components/feedback/loading-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api/errors";
import { ChatCitations } from "@/features/chat/components/chat-citations";
import { DeleteConversationDialog } from "@/features/conversations/components/delete-conversation-dialog";
import {
  useConversation,
  useConversationMessages,
} from "@/features/conversations/hooks";
import { useDocumentList } from "@/features/documents/hooks";
import { streamChatCompletion } from "@/features/chat/streaming-chat-service";
import type { SSEPayload } from "@/features/chat/sse-parser";
import type { CitationResponse } from "@/types/api";

type ChatPanelProps = {
  workspaceId: string;
  conversationId: string;
};

function isMeaningfulMetadata(value: string | null | undefined): boolean {
  if (!value) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return normalized !== "none" && normalized !== "unknown";
}

export function ChatPanel({
  workspaceId,
  conversationId,
}: ChatPanelProps) {
  const [question, setQuestion] = useState("");
  const [selectedDocumentIds, setSelectedDocumentIds] = useState<string[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState("");
  const [streamCitations, setStreamCitations] = useState<CitationResponse[]>([]);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const messagesQuery = useConversationMessages(
    workspaceId,
    conversationId,
  );
  const conversationQuery = useConversation(workspaceId, conversationId);
  const documentsQuery = useDocumentList({
    workspace_id: workspaceId,
    offset: 0,
    limit: 100,
  });
  const messages =
    messagesQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const documents =
    documentsQuery.data?.items.filter(
      (document) => document.status === "ready",
    ) ?? [];
  const availableDocumentIds = new Set(
    documents.map((document) => document.id),
  );
  const activeSelectedDocumentIds = selectedDocumentIds.filter((id) =>
    availableDocumentIds.has(id),
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function sendQuestion() {
    const trimmed = question.trim();
    if (
      !trimmed ||
      trimmed.length > 10_000 ||
      isStreaming
    ) {
      return;
    }

    setSendError(null);
    setPendingQuestion(trimmed);
    setStreamedText("");
    setStreamCitations([]);
    setQuestion("");
    setIsStreaming(true);
    const abortController = new AbortController();
    abortRef.current = abortController;

    try {
      await streamChatCompletion({
        workspace_id: workspaceId,
        conversation_id: conversationId,
        question: trimmed,
        document_ids: activeSelectedDocumentIds,
      }, {
        signal: abortController.signal,
        onEvent: (event: SSEPayload) => {
          if (event.event === "citations") {
            setStreamCitations(event.data.citations);
          } else if (event.event === "token") {
            setStreamedText((current) => current + event.data.text);
          } else if (event.event === "error") {
            setSendError(event.data.text);
          }
        },
        onMalformed: (malformed) => {
          setSendError(
            malformed.reason === "invalid_json"
              ? "The chat stream returned malformed JSON."
              : "The chat stream returned an invalid event.",
          );
        },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setSendError("Response generation was cancelled.");
      } else {
        setSendError(
          error instanceof ApiError
            ? error.message
            : "The assistant could not answer because the stream was interrupted.",
        );
      }
    } finally {
      setIsStreaming(false);
      setPendingQuestion(null);
      abortRef.current = null;
      setStreamedText("");
      setStreamCitations([]);
      await messagesQuery.refetch();
      composerRef.current?.focus();
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendQuestion();
    }
  }

  return (
    <main className="min-w-0 flex-1">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col px-4 py-5 md:px-8">
        <header className="flex items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-sm text-muted-foreground">DocuMind Chat</p>
            <p className="mt-1 font-semibold">
              {conversationQuery.data?.title ?? "Document-grounded answer"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeSelectedDocumentIds.length > 0 ? (
              <Badge variant="secondary">
                {activeSelectedDocumentIds.length} document
                {activeSelectedDocumentIds.length === 1 ? "" : "s"} selected
              </Badge>
            ) : (
              <Badge variant="outline">All retrieved documents</Badge>
            )}
            <DeleteConversationDialog
              workspaceId={workspaceId}
              conversationId={conversationId}
              conversationTitle={
                conversationQuery.data?.title ?? "This conversation"
              }
            />
          </div>
        </header>

        {documentsQuery.isLoading ? (
          <div className="mt-4">
            <LoadingState label="Loading document context" />
          </div>
        ) : documentsQuery.isError ? (
          <div className="mt-4">
            <ErrorState
              description="Document context could not be loaded."
              onRetry={() => void documentsQuery.refetch()}
            />
          </div>
        ) : documents.length > 0 ? (
          <section className="mt-4" aria-labelledby="document-context-heading">
            <p
              id="document-context-heading"
              className="text-xs font-medium uppercase tracking-wide text-muted-foreground"
            >
              Selected document context
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {documents.map((document) => {
                const selected = activeSelectedDocumentIds.includes(document.id);
                return (
                  <button
                    key={document.id}
                    type="button"
                    aria-pressed={selected}
                    className={`max-w-xs rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      selected
                        ? "border-primary bg-primary/10"
                        : "border-border hover:bg-muted"
                    }`}
                    onClick={() =>
                      setSelectedDocumentIds(
                        selected
                          ? activeSelectedDocumentIds.filter(
                              (id) => id !== document.id,
                            )
                          : [...activeSelectedDocumentIds, document.id],
                      )
                    }
                  >
                    {document.title}
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        <section
          className="mt-5 flex-1 space-y-5 overflow-y-auto"
          aria-label="Chat messages"
          aria-live="polite"
        >
          {messagesQuery.isLoading ? (
            <LoadingState label="Loading message history" />
          ) : messagesQuery.isError ? (
            <ErrorState
              description="Conversation history could not be loaded."
              onRetry={() => void messagesQuery.refetch()}
            />
          ) : messages.length === 0 && !pendingQuestion ? (
            <EmptyState
              title="Start a conversation"
              description="Ask a question grounded in your workspace documents."
            />
          ) : (
            <>
              {messages.map((message) => (
                <article
                  key={message.id}
                  className={`rounded-xl border p-4 ${
                    message.role === "assistant"
                      ? "max-w-3xl bg-muted/40"
                      : "ml-auto max-w-2xl bg-card"
                  }`}
                  aria-label={
                    message.role === "assistant"
                      ? "Assistant message"
                      : "User message"
                  }
                >
                  {message.role === "assistant" ? (
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeSanitize]}
                      skipHtml
                      components={{
                        a: ({ href, children }) =>
                          href ? (
                            <a
                              href={href}
                              target={href.startsWith("http") ? "_blank" : undefined}
                              rel={
                                href.startsWith("http")
                                  ? "noopener noreferrer"
                                  : undefined
                              }
                              className="text-primary underline"
                            >
                              {children}
                            </a>
                          ) : (
                            <>{children}</>
                          ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  ) : (
                    <p className="whitespace-pre-wrap break-words text-sm leading-7">
                      {message.content}
                    </p>
                  )}

                  {message.role === "assistant" &&
                  Array.isArray(message.citations) &&
                  message.citations.length > 0 ? (
                    <ChatCitations
                      workspaceId={workspaceId}
                      citations={message.citations}
                    />
                  ) : null}

                  {message.role === "assistant" &&
                  isMeaningfulMetadata(
                    typeof message.metadata?.provider === "string"
                      ? message.metadata.provider
                      : undefined,
                  ) ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      {typeof message.metadata.provider === "string"
                        ? message.metadata.provider
                        : ""}
                      {isMeaningfulMetadata(
                        typeof message.metadata.model === "string"
                          ? message.metadata.model
                          : undefined,
                      )
                        ? ` · ${String(message.metadata.model)}`
                        : ""}
                    </p>
                  ) : null}
                </article>
              ))}

              {pendingQuestion ? (
                <div className="space-y-3" aria-label="Pending response">
                  <article className="ml-auto max-w-2xl rounded-xl border bg-card p-4 text-sm">
                    {pendingQuestion}
                  </article>
                  <article className="max-w-3xl rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
                    {streamedText ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        rehypePlugins={[rehypeSanitize]}
                        skipHtml
                      >
                        {streamedText}
                      </ReactMarkdown>
                    ) : (
                      "Thinking..."
                    )}
                    {streamCitations.length > 0 ? (
                      <ChatCitations
                        workspaceId={workspaceId}
                        citations={streamCitations}
                      />
                    ) : null}
                  </article>
                </div>
              ) : null}
            </>
          )}
        </section>

        {sendError ? (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {sendError}
          </p>
        ) : null}

        <form
          className="mt-5 flex items-end gap-2 border-t border-border pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void sendQuestion();
          }}
        >
          <Textarea
            ref={composerRef}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={10_000}
            rows={2}
            placeholder="Ask a question about these documents..."
            aria-label="Chat message"
          />
          <Button
            type="submit"
            size="icon-lg"
            disabled={
              isStreaming ||
              question.trim().length === 0 ||
              question.length > 10_000
            }
            aria-label="Send message"
          >
            <SendIcon />
          </Button>
        </form>
      </div>
    </main>
  );
}
