# AI workflow

Tool: Claude Code (Claude Opus 5.5). This log records what happened, including
mistakes. Entries about AI work were written by the AI and should be reviewed by the
candidate before submission.

## Milestone 1 (December 13, 2026)

### Prompt

The candidate supplied one detailed brief: the requirements, a proposed stack, the
access model, engineering standards, six milestones and a list of features to leave
out. It asked the AI to assess the architecture, implement Milestone 1 only, run
real checks and stop for review.

### Specified in the candidate's brief

- React, TypeScript, Vite, Tiptap 3, Express, PostgreSQL with `pg`, Zod, Vitest,
  Supertest, Playwright, Docker Compose, Render and Neon, as a single deployable app.
- Owner and shared-user permissions, enforced on the backend.
- Rich text as structured JSON, with optimistic version checking.
- Demo accounts clearly labelled as not production authentication.
- No real-time editing, comments, version history, PDF export or DOCX parsing.

### Chosen by the AI, pending candidate review

- Keep the proposed architecture. No simpler alternative was judged worth a change.
- One npm package instead of separate client and server workspaces.
- Database-backed sessions instead of signed cookies.
- 404 instead of 403 for people without access.
- One version number covering both title and content.
- A server-side allowlist of rich-text nodes.
- A separate liveness endpoint for Render.
- No document deletion, because the brief did not ask for it.

### Considered and not used

- Embedded PostgreSQL for tests: considered because Docker was not running at first.
  Docker started normally, so tests use the same database as development.
- A migration framework: unnecessary for a first schema.

### Problems found and corrected

1. **The development page did not load.** The AI configured the Vite proxy for `/api`,
   which is a prefix match and also captured the client module `/api.ts`. The build and
   all API tests passed; opening the page in a browser exposed it. The rule is now `/api/`.
2. **One scaffolding command was too long for Windows.** It did not run and was split up.

### Verification

| Check | Result |
| --- | --- |
| `npm run build` (includes type checks) | Passed |
| `npm test` | 34 of 34 passed |
| Compiled server with `NODE_ENV=production` | Served client and API; a document and a session survived a restart |
| Missing or unreachable database at startup | Clear message, exit code 1 |
| `npm run dev` in a browser | Alice, Bob and Charlie each saw the correct owned and shared lists |
| `npm audit` | 0 vulnerabilities |
| Fresh clone on Windows: `npm ci`, build, test | Passed, 34 of 34 |
| Fresh clone in a Linux `node:24` container, using the `render.yaml` build and start commands | Built, started, health and index returned 200 |

The tests passed on their first run, so five protections were broken on purpose, one
at a time, to check that the tests notice. All five were caught: version check (2 tests
failed), document access (4), owner-only sharing (1), not restoring revoked access on
restart (1) and the nesting limit (1). The code was then restored and passed again.

Not verified: anything on Render or Neon.
