# AI workflow

The product is called **Scribe**. It had the working name Draftspace during Milestones 1
to 3, and the repository, package and database still use that name.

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

### Chosen by the AI (reviewed by the candidate after the milestone; see below)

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

### Candidate review

The candidate reviewed the Milestone 1 report and explicitly approved:

- 404 for inaccessible documents.
- Owner-only renaming and sharing management, with shared users able to edit content.
- A single version for title and content.
- Headings limited to levels 1 to 3.
- No document deletion.
- A single npm package.
- Clearly labelled demonstration authentication.

Database-backed sessions and the separate liveness endpoint were in the documentation but
were not named in that approval.

## Milestones 2 and 3 (December 13, 2026)

### Prompt

The candidate asked for both milestones together, with priority on a complete, usable
application over visual refinement. The brief required explicit saving, conflict handling
without silent overwrites, protection of unsaved edits, `.txt` import, a sharing dialog,
a test using real editor output, and browser tests for nine named scenarios.

### Chosen by the AI, pending candidate review

- On a conflict, offer "save as a copy" or "load latest", and no forced overwrite.
- Keep edits on screen when access was revoked, and let the user save them as a copy.
- Validate and convert imported files on the server, with a 200 KB limit.
- Detect that another tab switched demo user. The brief did not ask for this. Without it,
  Alice's tab could save as Bob, which a reviewer testing with two tabs would likely hit.
- Put the document id in the address, without a router library.
- Run browser tests against the compiled production server, not the development server.

### Problems found and corrected

1. **The unsaved-changes dialog focused "Discard changes" first,** so pressing Enter would
   have thrown away the edits. Found by looking at the dialog in a browser. "Save and
   continue" is now first, and a test checks the focus.
2. **Switching user could reopen the previous user's document.** The new workspace could
   read the old address before it was cleared. Found by reading the code before it ran.
3. **The server accepted list items that the editor cannot represent.** The server rule now
   matches Tiptap: a list item starts with a paragraph. One Milestone 1 test had used such
   content and was corrected.
4. **Browser tests depended on leftovers from the API tests,** which rename the welcome
   document in the shared test database. The browser suite now resets the database first.
5. **Two new tests were wrong, not the application.** The headless editor needed JSON
   starting content, and Playwright's reload never finishes after the prompt is dismissed.

### Verification

| Check | Result |
| --- | --- |
| `npm run build` (includes type checks) | Passed |
| `npm test` | 50 of 50 passed |
| `npm run test:e2e` | 9 of 9 passed in Chromium |
| Unsaved-changes check removed on purpose | Caught by a browser test |
| Tab and user check removed on purpose | Caught by a browser test |
| Used by hand in a browser at 1280 px | User switch, writing, sharing dialog, unsaved dialog |
| Screenshots inspected at 320, 375 and 1280 px | No horizontal overflow |
| Fresh clone on Windows: install, build, both test suites | Passed, 50 of 50 and 9 of 9 |
| Fresh clone in a Linux `node:24` container, using the `render.yaml` build and start commands | Built, started, health and index returned 200 |

Not verified: Firefox, Safari, physical phones, screen readers, Render and Neon.

## Pre-deployment changes (December 13, 2026)

### Candidate decisions

- Named the product **Scribe**, keeping internal identifiers where a change was unnecessary.
- Approved the cross-tab identity protection, server-side text import, resolving conflicts
  by saving a copy, and document-specific addresses.
- Required the public demo to say that it is a shared sandbox and that users should not
  enter private information.
- Authorized a private GitHub repository and a push after a secret audit.
- Chose to test the application personally in Firefox before any public deployment.

### Done by the AI

- Renamed the visible product, the seeded welcome document and the planned Render service,
  whose name becomes part of the public address.
- Added the sandbox notice before sign-in and permanently in the sidebar, with a browser test.
- Fitted the toolbar on one row at 375 px. The first attempt cut "Heading 1" down to
  "Heading"; inspecting the screenshot exposed it.

### Verification

| Check | Result |
| --- | --- |
| `npm run build` (includes type checks) | Passed |
| `npm test` | 50 of 50 passed |
| `npm run test:e2e` | 10 of 10 passed in Chromium |
| Secret audit of all files in every commit | No keys, tokens, private keys, hosted database addresses or local paths. Only the local Docker credentials and a dummy test address |
