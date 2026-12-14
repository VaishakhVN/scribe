/** API contract shared by the server and the client. */

export interface User {
  id: string;
  username: string;
  displayName: string;
}

/** What an owner can grant. Viewers can only read; editors can also change the content. */
export const SHARE_ROLES = ['viewer', 'editor'] as const;
export type ShareRole = (typeof SHARE_ROLES)[number];
export type DocumentRole = 'owner' | ShareRole;

export interface Collaborator extends User {
  role: ShareRole;
}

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

/** Tiptap/ProseMirror JSON, restricted to the node types Scribe supports. */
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
