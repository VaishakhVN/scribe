import { ACTING_USER_HEADER } from '../shared/limits';
import type {
  ApiErrorBody,
  Collaborator,
  DocumentDetail,
  DocumentList,
  RichTextNode,
  ShareRole,
  User,
} from '../shared/types';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : 'Something went wrong.';
export const hasCode = (err: unknown, ...codes: string[]) =>
  err instanceof ApiRequestError && codes.includes(err.code);

/** The user this tab is working as; see ACTING_USER_HEADER. */
let actingUserId: string | undefined;
let onSessionLost: (message: string) => void = () => {};

export function setActingUser(id: string | undefined) {
  actingUserId = id;
}
export function setSessionLostHandler(handler: (message: string) => void) {
  onSessionLost = handler;
}

async function request<T>(method: string, path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (actingUserId) headers.set(ACTING_USER_HEADER, actingUserId);

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...options, method, headers });
  } catch {
    throw new ApiRequestError(
      0,
      'NETWORK_ERROR',
      'Cannot reach the server. Check your connection and try again.',
    );
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) return body as T;

  const error = (body as Partial<ApiErrorBody> | null)?.error;
  const failure = new ApiRequestError(
    res.status,
    error?.code ?? 'UNKNOWN',
    error?.message ?? `The server is unavailable (${res.status}). Please try again.`,
  );
  if (actingUserId && hasCode(failure, 'SESSION_CHANGED', 'UNAUTHENTICATED')) {
    onSessionLost(
      failure.code === 'SESSION_CHANGED' ? failure.message : 'Your demo session has ended.',
    );
  }
  throw failure;
}

const withJson = (data: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
});

export const api = {
  demoUsers: () => request<{ users: User[] }>('GET', '/demo-users'),
  currentUser: () => request<{ user: User }>('GET', '/session'),
  signIn: (username: string) => request<{ user: User }>('POST', '/session', withJson({ username })),

  listDocuments: () => request<DocumentList>('GET', '/documents'),
  getDocument: (id: string) =>
    request<DocumentDetail>('GET', `/documents/${encodeURIComponent(id)}`),
  createDocument: (input: { title?: string; content?: RichTextNode }) =>
    request<DocumentDetail>('POST', '/documents', withJson(input)),
  updateDocument: (
    id: string,
    input: { version: number; title?: string; content?: RichTextNode },
  ) => request<DocumentDetail>('PATCH', `/documents/${id}`, withJson(input)),
  importFile: (file: File) =>
    request<DocumentDetail>('POST', '/documents/import', {
      headers: {
        'Content-Type': 'text/plain',
        'X-File-Name': encodeURIComponent(file.name.toWellFormed()),
      },
      body: file,
    }),

  listShares: (id: string) => request<{ sharedWith: Collaborator[] }>('GET', `/documents/${id}/shares`),
  /** Gives access, or changes the role of someone who already has it. */
  share: (id: string, username: string, role: ShareRole) =>
    request<{ sharedWith: Collaborator[] }>(
      'POST',
      `/documents/${id}/shares`,
      withJson({ username, role }),
    ),
  revokeShare: (id: string, userId: string) =>
    request<{ sharedWith: Collaborator[] }>('DELETE', `/documents/${id}/shares/${userId}`),
};
