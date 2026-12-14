# Scribe

A lightweight collaborative document editor: create rich-text documents, share
them with other people, and never silently overwrite someone else's changes.

![Scribe editor](docs/screenshots/editor.png)

**Live demo: <https://scribe-vmtq.onrender.com>.** It is a shared sandbox, so do not enter private
information. After 15 idle minutes the first visit takes about a minute.

## What it does

- Create, rename, edit, save and reopen documents.
- Bold, italic, underline, headings 1 to 3, bulleted and numbered lists, undo and redo.
- Import a plain-text `.txt` file (UTF-8 or UTF-16, up to 200 KB) as a new document.
- Share a document with another demo user as a **Viewer** (read only) or **Editor**, change the
  role later, and remove access again.
- Start from a blank page, a Meeting notes or Project brief template, or an imported file.
- Browse Home, My documents and Shared with me, and search every document you can open by title.
- Light and dark themes: follows the system until you choose one.
- Warn before unsaved edits are lost, and never overwrite a newer version.

## Run locally

Requires Node.js 22.12+ and Docker.

```sh
npm ci
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
npm run db:up            # PostgreSQL 17 on localhost:5433
npm run dev              # open http://localhost:5173
```

Tables and demo data are created when the server starts.

If the browser cannot connect to `localhost:5173`, stop the command, run `npm run dev:server` and
`npm run dev:client -- --host 127.0.0.1` in two terminals, and open <http://127.0.0.1:5173>.

## Demo users

Sign in as **Alice**, **Bob** or **Charlie**, and switch at the bottom of the sidebar.
There is no password: this is a demonstration mechanism, not production
authentication. "Welcome to Scribe" is owned by Alice and shared with Bob; Charlie
cannot see it.

**A public deployment is a shared sandbox.** Anyone with the link can act as any demo user
and read or change these documents, so do not enter private information. The app says so
before sign-in and in the sidebar.

Tabs in one browser share a single demo user. To work as two people side by side, open
the second one in a private window.

## Try it

1. As Alice, create a document, format some text and press **Save** (or Ctrl+S).
2. Choose **Share**, pick **Editor** for Bob and give access.
3. Switch to Bob. The document is under "Shared with me"; Bob can edit it, but cannot
   rename or share it.
4. Copy the address, switch to Charlie and open it: access is denied.
5. As Alice, change Bob to **Viewer**. Bob can now read the document but not change it.
6. For a version conflict, make Bob an Editor again. Open the document as Alice and, in a
   private window, as Bob. Edit in both, save one, then save the other.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | API on port 3000 and Vite on port 5173, with reload |
| `npm run typecheck` | Type-check client, server and tests |
| `npm test` | API and editor-contract tests against the `draftspace_test` PostgreSQL database |
| `npm run test:e2e` | Build, then run browser tests against the compiled app and the test database |
| `npm run build` | Type-check, then compile the client and server to `dist/` |
| `npm start` | Run the compiled server (set `NODE_ENV=production` to serve the client) |
| `npm run db:down` | Stop the database and keep its data |

Before the first `npm run test:e2e`, install its browser once with
`npx playwright install chromium`.

The repository, npm package and database keep the working name `draftspace`.

## Configuration

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `TEST_DATABASE_URL` | tests only | The name must end in `_test`; the suite deletes all rows |
| `PORT` | no | Defaults to 3000 |
| `NODE_ENV` | no | `production` serves the client and makes cookies `Secure` |

## API

Errors always have the shape `{ "error": { "code", "message", "details"? } }`.

| Method and path | Who | Purpose |
| --- | --- | --- |
| `GET /api/health` | anyone | Server and database status |
| `GET /api/health/live` | anyone | Server status only, for the host's polling |
| `GET /api/demo-users` | anyone | Accounts available for sign-in |
| `POST /api/session` `{username}` | anyone | Sign in or switch user |
| `GET /api/session`, `DELETE /api/session` | user, anyone | Current user, sign out |
| `GET /api/documents` | user | `{ owned, shared }` |
| `POST /api/documents` `{title?, content?}` | user | Create |
| `POST /api/documents/import` | user | Create from a `.txt` request body (`Content-Type: text/plain`, URI-encoded name in `X-File-Name`) |
| `GET /api/documents/:id` | owner, editor, viewer | Open |
| `PATCH /api/documents/:id` `{version, content?, title?}` | owner, editor | Save; only the owner may send `title` |
| `GET /api/documents/:id/shares` | owner | List people with access and their roles |
| `POST /api/documents/:id/shares` `{username, role?}` | owner | Share as `viewer` (default) or `editor`, or change a role |
| `DELETE /api/documents/:id/shares/:userId` | owner | Revoke |

## Deployment

The application runs at <https://scribe-vmtq.onrender.com> as one free Render web service with a
free Neon database. [DEPLOYMENT.md](DEPLOYMENT.md) has the steps, the cost notes and the
verification results.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and
[AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
