export type ConversationCitation = {
  source_number: number;
  document_id: string;
  chunk_id: string;
  page_numbers: number[];
  score: number;
};

export type ConversationMessage = {
  id: string;
  role: string;
  content: string;
  sequence: number;
  citations: ConversationCitation[];
  metadata: Record<string, unknown>;
};

export type ConversationMessagePage = {
  items: ConversationMessage[];
  total: number;
  offset: number;
  limit: number;
};
