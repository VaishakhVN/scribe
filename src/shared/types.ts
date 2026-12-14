/** API contract shared by the server and the client. */

export interface User {
  id: string;
  username: string;
  displayName: string;
}

export type DocumentRole = 'owner' | 'editor';

export interface DocumentSummary {
  id: string;
  title: string;
  role: DocumentRole;
  owner: User;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface RichTextMark {
  type: 'bold' | 'italic' | 'underline';
}

/** Tiptap/ProseMirror JSON, restricted to the node types Draftspace supports. */
export interface RichTextNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichTextNode[];
  marks?: RichTextMark[];
  text?: string;
}

export interface DocumentDetail extends DocumentSummary {
  content: RichTextNode;
}

export interface DocumentList {
  owned: DocumentSummary[];
  shared: DocumentSummary[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
