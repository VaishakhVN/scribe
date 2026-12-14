# Draftspace

A lightweight collaborative document editor: create rich-text documents, share
them with other people, and never silently overwrite someone else's changes.

**Status: Milestone 1 of 6.** The backend, database, access control and API tests
are complete. The frontend is only a connectivity check. The editor, file import
and sharing dialog are not built yet, and there is no public deployment.

## Run locally

Requires Node.js 22.12+ and Docker.

```sh
npm ci
cp .env.example .env     # PowerShell: Copy-Item .env.example .env
npm run db:up            # PostgreSQL 17 on localhost:5433
npm run dev              # open http://localhost:5173
```

Tables and demo data are created when the server starts.

## Demo users

Sign in as **Alice**, **Bob** or **Charlie**. There is no password: this is a
demonstration mechanism, not production authentication. "Welcome to Draftspace" is
owned by Alice and shared with Bob; Charlie cannot see it.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | API on port 3000 and Vite on port 5173, with reload |
| `npm run typecheck` | Type-check client, server and tests |
| `npm test` | API tests against the `draftspace_test` PostgreSQL database |
| `npm run build` | Type-check, then compile the client and server to `dist/` |
| `npm start` | Run the compiled server (set `NODE_ENV=production` to serve the client) |
| `npm run db:down` | Stop the database and keep its data |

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
| `GET /api/documents/:id` | owner, editor | Open |
| `PATCH /api/documents/:id` `{version, content?, title?}` | owner, editor | Save; only the owner may send `title` |
| `GET /api/documents/:id/shares` | owner | List people with access |
| `POST /api/documents/:id/shares` `{username}` | owner | Share |
| `DELETE /api/documents/:id/shares/:userId` | owner | Revoke |

## Deployment

`render.yaml` describes one Render web service backed by a Neon database. It has
not been deployed or tested on Render yet.

1. Create a Neon project and copy its connection string.
2. Push this repository to GitHub and create a Render Blueprint from it.
3. Enter the connection string as `DATABASE_URL` when Render asks.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design and
[AI_WORKFLOW.md](AI_WORKFLOW.md) for how AI was used.
