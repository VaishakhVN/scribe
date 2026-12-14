import type { ApiErrorBody, DocumentList, User } from '../shared/types';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new ApiRequestError(0, 'NETWORK_ERROR', 'Cannot reach the server.');
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (body as Partial<ApiErrorBody> | null)?.error;
    throw new ApiRequestError(
      res.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? `The server returned an error (${res.status}).`,
    );
  }
  return body as T;
}

export const api = {
  health: () => request<{ status: string; database: string }>('/health'),
  demoUsers: () => request<{ users: User[] }>('/demo-users'),
  signIn: (username: string) =>
    request<{ user: User }>('/session', { method: 'POST', body: JSON.stringify({ username }) }),
  documents: () => request<DocumentList>('/documents'),
};
