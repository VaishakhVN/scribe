# Architecture

Describes the application as of Milestone 3.

## Overview

```
Browser (React, Tiptap)  --/api-->  Express  --pg-->  PostgreSQL
```

One npm package and one deployable process. In production Express serves both the
API and the compiled client, so there is no CORS and the session cookie is
same-origin. In development Vite serves the client and proxies `/api/`.

| Path | Responsibility |
| --- | --- |
| `src/shared/` | API types and limits used by both sides |
| `src/server/app.ts` | Builds the Express app; tests use it without opening a port |
| `src/server/index.ts` | Configuration, database initialization, startup, shutdown |
| `src/server/auth.ts` | Demo sessions |
| `src/server/documents.ts` | Every document and sharing query, with authorization |
| `src/server/validation.ts` | Zod schemas, including the rich-text allowlist |
| `src/server/import.ts` | Converts an uploaded text file to a document |
| `src/server/schema.ts`, `seed.ts` | Idempotent tables and demo data |
| `src/client/App.tsx` | Session: loading, sign-in, current user |
| `src/client/Workspace.tsx` | Workspace page or open document, and every action that leaves it |
| `src/client/Library.tsx`, `places.ts`, `templates.ts` | Home, My documents, Shared with me; search; templates |
| `src/client/theme.tsx`, `public/theme.js` | Light and dark themes |
| `src/client/DocumentEditor.tsx` | One open document: title, editor, sharing, save problems |
| `src/client/useDocumentDraft.ts` | Unsaved-change tracking and saving |
| `src/client/editorExtensions.ts` | The Tiptap schema |

## Data model

- `users`: unique `username`.
- `sessions`: hash of the token, user, expiry.
- `documents`: `owner_id`, `title` (1 to 200 characters), `content` (JSONB), `version`.
- `document_shares`: primary key `(document_id, user_id)`; `role` is `viewer` or
  `editor`, enforced by a check constraint.

All foreign keys cascade on delete.

## Access control

| Action | Owner | Editor | Viewer | Anyone else |
| --- | --- | --- | --- | --- |
| Open | yes | yes | yes | 404 |
| Edit content | yes | yes | 403 | 404 |
| Rename | yes | 403 | 403 | 404 |
| List, add, change or revoke shares | yes | 403 | 403 | 404 |

Access is part of each SQL query. People without access get 404 instead of 403, so
the API does not confirm that a document exists. The browser hides controls that a role
cannot use, but only the server's checks count.

**Permission changes and saves take turns.** Each save, share, role change and revocation
first locks the document's row, then reads the permission. Without the lock, a save that had
to wait could finish using a permission that was removed while it waited. Once the owner sees
that a change succeeded, no later save can use the old permission.

**A document that is already open** picks up its new role when the person returns to the
window. If they have unsaved edits, nothing is replaced: the save is refused and they can
keep the text as their own copy. Changing the screen sooner would need real-time updates,
which are out of scope; the server applies the change immediately either way.

## Saving and conflicts

A save sends the `version` it started from. One `UPDATE` checks permission and version
and increments the version, so of several simultaneous saves exactly one succeeds.
The others get `409 VERSION_CONFLICT` with `currentVersion`. Title and content share
one version number, so a rename also makes another person's open copy stale. That is
stricter than necessary, but simple and never loses data.

In the browser, saving is explicit. A rejected save keeps the edits on screen and
offers to save them as a new document or to discard them and load the latest version.
There is deliberately no "overwrite anyway". Edits typed while a save is running stay
marked as unsaved. Opening, creating, importing and switching user all pass through one
function that asks first when there are unsaved edits; the browser's own prompt covers
closing and reloading the tab.

If a save succeeds but its response is lost, the next attempt reports a conflict with
the user's own change. Nothing is lost, but the message is misleading in that case.

## Content safety

Content is Tiptap JSON, never HTML. The server accepts only paragraphs, headings 1
to 3, bulleted and numbered lists, line breaks, and bold, italic and underline.
Unknown nodes and marks are rejected and unknown attributes are dropped. Nesting is
limited before the recursive schema runs, and request bodies are limited to 1 MB.

The editor must enable exactly the same formatting, or saves would fail.
`tests/editor-contract.test.ts` compares the two schemas and passes content generated
by the real Tiptap engine through the server's validation.

## File import

The browser sends the file itself, and the server checks the extension, size, encoding
and content; the browser's own checks only give faster feedback. Blank lines separate
paragraphs and single line breaks are kept. Several blank lines in a row become one
paragraph break. The text becomes JSON text nodes and is never parsed as HTML. A file
with so many lines that its JSON would approach the 1 MB save limit is refused, so an
imported document can always be edited and saved.

## Demo authentication

Signing in needs only a username, so **anyone can act as any demo user**. Behind that,
sessions are realistic: random 256-bit tokens stored as SHA-256 hashes, 7-day expiry,
and `HttpOnly`, `SameSite=Lax` cookies that are `Secure` in production. Real
authentication would replace only the `POST /api/session` handler.

Tabs share one cookie, so switching user in one tab also changes who the others act as.
Each request therefore names the user its tab is showing, and the server refuses a
mismatch with `409 SESSION_CHANGED`. The header only narrows access, never grants it.

## Trade-offs

- **Schema created and upgraded at startup, no migration tool.** Every statement is safe to
  repeat. This suits additive changes such as the `role` column, whose default keeps existing
  shares as editors. Anything that rewrites data would need real migrations.
- **New shares default to Viewer in the application, but to `editor` in the table.** The
  table default only describes rows from before roles existed, and rows written by the first
  release if it is restored. See "Roll back" in `DEPLOYMENT.md`.
- **Database sessions, not signed cookies.** One more query per request, but sign-out
  takes effect immediately and there is no signing secret to manage.
- **Two health endpoints.** Render polls the one that skips the database, so polling
  does not keep Neon awake or restart the app during a database outage.
- **No router library.** One address pattern, `/d/:id`, lets a refresh or link reopen a
  document. Moving between documents does not add browser history entries.
- **Search covers titles, in the browser.** The list already holds every title the user can
  open and nothing else, so search needs no new endpoint and cannot reveal other documents.
  Searching document text would need a server query.
- **Templates are client-side content** sent to the ordinary create endpoint, so they pass the
  same validation as any document. Tests save each one and reopen it.
- **One set of colour tokens.** Each has a light and a dark value (CSS `light-dark()`), so
  components do not know the theme. A small script applies a saved choice before first paint.
- **Sharing lists all demo users.** Right for three seeded accounts; real use would need
  a search by name or email.
- **Tests use real PostgreSQL.** They need Docker, but constraints, JSONB and
  concurrent updates are what the tests are meant to check.

Out of scope: real-time editing, comments, version history, PDF export, DOCX import
and production authentication. Deleting documents was not in the requirements and is
not implemented: in a shared demo, any visitor could use it to remove the examples.
`DEPLOYMENT.md` describes how the operator removes specific documents.
