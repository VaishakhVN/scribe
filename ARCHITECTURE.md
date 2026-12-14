# Architecture

Describes Milestone 1. Planned parts are marked as such.

## Overview

```
Browser (React, Vite)  --/api-->  Express  --pg-->  PostgreSQL
```

One npm package and one deployable process. In production Express serves both the
API and the compiled client, so there is no CORS and the session cookie is
same-origin. In development Vite serves the client and proxies `/api/`.

| Path | Responsibility |
| --- | --- |
| `src/shared/types.ts` | API contract used by both sides |
| `src/server/app.ts` | Builds the Express app; tests use it without opening a port |
| `src/server/index.ts` | Configuration, database initialization, startup, shutdown |
| `src/server/auth.ts` | Demo sessions |
| `src/server/documents.ts` | Every document and sharing query, with authorization |
| `src/server/validation.ts` | Zod schemas, including the rich-text allowlist |
| `src/server/schema.ts`, `seed.ts` | Idempotent tables and demo data |
| `src/client/` | Connectivity check; becomes the workspace in Milestone 2 |

## Data model

- `users`: unique `username`.
- `sessions`: hash of the token, user, expiry.
- `documents`: `owner_id`, `title` (1 to 200 characters), `content` (JSONB), `version`.
- `document_shares`: primary key `(document_id, user_id)`; a row grants edit access.

All foreign keys cascade on delete.

## Access control

| Action | Owner | Shared user | Anyone else |
| --- | --- | --- | --- |
| Open, edit content | yes | yes | 404 |
| Rename | yes | 403 | 404 |
| View, add or revoke shares | yes | 403 | 404 |

Access is part of each SQL query. People without access get 404 instead of 403, so
the API does not confirm that a document exists.

## Saving and conflicts

A save sends the `version` it started from. One `UPDATE` checks access and version
and increments the version, so of several simultaneous saves exactly one succeeds.
The others get `409 VERSION_CONFLICT` with `currentVersion`. Title and content share
one version number, so a rename also makes another person's open copy stale. That is
stricter than necessary, but simple and never loses data.

## Content safety

Content is Tiptap JSON, never HTML. The server accepts only paragraphs, headings 1
to 3, bulleted and numbered lists, line breaks, and bold, italic and underline.
Unknown nodes and marks are rejected and unknown attributes are dropped. Nesting is
limited before the recursive schema runs, and request bodies are limited to 1 MB.
The Milestone 2 editor must enable the same set of extensions, or saves will fail.

## Demo authentication

Signing in needs only a username, so **anyone can act as any demo user**. Behind that,
sessions are realistic: random 256-bit tokens stored as SHA-256 hashes, 7-day expiry,
and `HttpOnly`, `SameSite=Lax` cookies that are `Secure` in production. Real
authentication would replace only the `POST /api/session` handler.

## Trade-offs

- **Schema created at startup, no migration tool.** Enough for a first release.
  Changing an existing table later would need real migrations.
- **Database sessions, not signed cookies.** One more query per request, but sign-out
  takes effect immediately and there is no signing secret to manage.
- **Two health endpoints.** Render polls the one that skips the database, so polling
  does not keep Neon awake or restart the app during a database outage.
- **Tests use real PostgreSQL.** They need Docker, but constraints, JSONB and
  concurrent updates are what the tests are meant to check.

Out of scope: real-time editing, comments, version history, PDF export, DOCX import
and production authentication. Deleting documents was not in the requirements and is
not implemented.
