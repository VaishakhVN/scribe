# AI workflow

The product is called **Scribe**. It had the working name Draftspace during Milestones 1
to 3, and the repository, package and database still use that name.

## Who did what

| | Role |
| --- | --- |
| **ChatGPT** | Analysed the requirements, recommended the architecture, split the work into milestones, drafted the implementation prompts, and later reviewed the source on GitHub |
| **Claude Code** (Claude Opus 5.5) | Wrote the code, tests and documentation, made the implementation decisions listed below, and ran the checks listed under "Verification" |
| **Candidate** | Directed both tools, supplied the prompts, approved or changed direction between milestones, named the product, authorized the repository, and is responsible for the submission |

Claude Code writes this log. It did not see the ChatGPT conversations, so ChatGPT's part is
recorded as the candidate reported it. Because ChatGPT helped write the prompts, a
requirement or decision that appears in a prompt is not necessarily the candidate's own
idea. "Approved" below means the candidate accepted it, not that they originated it or
verified it personally. Checks performed by the candidate are listed only under "Personal
Firefox test"; all others were run by Claude Code.

## Milestone 1 (December 13, 2026)

### Prompt

The candidate supplied one detailed brief, prepared with ChatGPT: the requirements, a
proposed stack, the access model, engineering standards, six milestones and a list of
features to leave out. It asked Claude Code to assess the architecture, implement Milestone 1 only, run
real checks and stop for review.

### Specified in the brief (candidate and ChatGPT)

- React, TypeScript, Vite, Tiptap 3, Express, PostgreSQL with `pg`, Zod, Vitest,
  Supertest, Playwright, Docker Compose, Render and Neon, as a single deployable app.
- Owner and shared-user permissions, enforced on the backend.
- Rich text as structured JSON, with optimistic version checking.
- Demo accounts clearly labelled as not production authentication.
- No real-time editing, comments, version history, PDF export or DOCX parsing.

### Chosen by Claude Code (approval recorded below)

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

1. **The development page did not load.** Claude Code configured the Vite proxy for `/api`,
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

### Approval

After the Milestone 1 report, the candidate's next prompt approved:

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

The prompt asked for both milestones together, with priority on a complete, usable
application over visual refinement. The brief required explicit saving, conflict handling
without silent overwrites, protection of unsaved edits, `.txt` import, a sharing dialog,
a test using real editor output, and browser tests for nine named scenarios.

### Chosen by Claude Code

The first, third, fourth and fifth items were approved in the next prompt.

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

### Decisions in the candidate's prompt

- Named the product **Scribe**, keeping internal identifiers where a change was unnecessary.
- Approved the cross-tab identity protection, server-side text import, resolving conflicts
  by saving a copy, and document-specific addresses.
- Required the public demo to say that it is a shared sandbox and that users should not
  enter private information.
- Authorized a private GitHub repository and a push after a secret audit.
- Required a personal Firefox test before any public deployment. Its result had not been
  reported when this section was written.

### Done by Claude Code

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

## Deployment preparation (December 13, 2026)

### Independent source review by ChatGPT

The candidate had ChatGPT review the GitHub repository, including `render.yaml`,
`README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `documents.ts` and `auth.ts`. As reported
by the candidate, it confirmed server-side access checks, database-level version checks,
database-backed sessions and configuration through environment variables. It was a review of
source code, not a test of the running application.

### Done by Claude Code

- Reviewed the database connection against Neon's documentation. No code change was needed.
- Fixed the Node version and region in `render.yaml`. It previously asked for Node "24",
  a form that Render's documentation does not describe.
- Wrote `DEPLOYMENT.md` and corrected this log's attribution, which had credited the
  candidate alone with content prepared with ChatGPT.

### Verification

| Check | Result |
| --- | --- |
| Neon's public certificate, TLS handshake only, no account used | Trusted by Node without extra configuration |
| API tests through required TLS and PgBouncer transaction pooling, as a local stand-in for Neon | 50 of 50 passed |
| Connection string as Neon issues it (`sslmode=require`) | Works with full certificate checks, and logs a driver warning |
| Same string with `sslmode=verify-full` | Works, no warning |
| Untrusted certificate, or a connection without TLS | Refused at startup with a clear message |
| `render.yaml` against Render's published schema | Valid: one web service, Free plan |
| `render.yaml` commands on Linux with Node 24.22.3 | Built and started; a document and a session survived a restart |

Not verified: a real Neon database, and anything on Render.

## Public deployment (December 13, 2026)

### Done by the candidate

- Created the Neon and Render accounts and deployed the service. The first deployment failed
  because `DATABASE_URL` had not been entered. The candidate found the cause, added the value
  in Render and redeployed successfully. Claude Code never had the connection string.

### Done by Claude Code

- Tested the live site and recorded the results in `DEPLOYMENT.md`.
- Confirmed that documents, sessions and revoked access survived a redeploy.
- Used a short dedicated script instead of the full browser suite, which would have left
  about a dozen test documents in the public demo.

### Problems found

- None in the application. The script's final check failed because it counted browser console
  messages for three 403 responses that it had provoked on purpose. Every step testing the
  application had passed by then, and it was not repeated, to avoid duplicate documents.

### Personal Firefox test

The candidate tested the deployed application in Firefox and reported confirming:

- sign-in
- document creation
- rich-text formatting
- saved status
- sharing controls
- `.txt` import
- the distinction between owned and shared documents

The candidate also noticed that normal tabs share one session, and approved keeping that.

Not reported, so not claimed as tested in Firefox: formatting after a refresh, editing as
the shared user, refusal of uninvited users, revoking access, version conflicts, protection
of unsaved edits, undo and redo, rejected import files and narrow screens. Claude Code
tested these in Chromium.

## Usability improvements (December 13, 2026)

### Candidate feedback

After testing in Firefox, the candidate asked for four improvements to be investigated and
proposed before any change: a title that is more obviously editable, better presentation of
long titles, a tip about using a private window for a second user, and a safe way to remove
specific test documents.

### Proposed by Claude Code and approved by the candidate

1. A permanent border, pencil icon and tooltip on the owner's title.
2. Titles that wrap in the document header and end in "…" in the sidebar.
3. A one-sentence private-window tip at sign-in and in the sidebar.
4. A documented database procedure instead of a Delete button, because any visitor to the
   shared demo could delete the examples. The candidate does the cleanup; Claude Code deleted
   no production documents.

### Problems found and corrected

- **One long title widened the whole sidebar list,** cutting off text without "…", including
  text unrelated to that title. Claude Code found this while investigating the feedback.
- The first height limit for wrapped titles hid the last line of a 137-character title on a
  phone. A new test caught it, and the limit was raised. Titles near the 200-character
  maximum may still scroll on narrow screens.

### Verification

| Check | Result |
| --- | --- |
| `npm test` | 50 of 50 passed |
| `npm run test:e2e` | 14 of 14 passed in Chromium, including 4 new tests |
| The 4 new tests against the previous interface | All failed, as they should |
| Cleanup statement on the local test database | Removed only the chosen document and its share; the welcome document was kept although its id was included |
| Live site after deployment, at 1280 and 375 px in Chromium | All three interface changes work; Bob has no title field and Charlie is refused. Nothing was saved: document writes were blocked in the test browser, and the long sidebar title was simulated there |

## Viewer and Editor roles (December 13, 2026)

### Decisions by the candidate

- Chose role-based sharing as the single optional stretch feature, and asked for an
  investigation and a proposal before any change.
- Reported that the assessment lists "Role-based sharing permissions beyond basic access" as
  an optional feature. Claude Code has not seen the original assessment document.
- Approved the proposal, Viewer as the preselected role, and five usability fixes.
- Required existing shares to stay editors, a separate branch, the `v1.0-checkpoint` tag, a
  Neon backup and a review before any merge or deployment, and a development cutoff.

### Proposed and implemented by Claude Code

- A `role` column on the existing sharing table, with permission checks on the server.
- Row locking, so that saves and permission changes on one document take turns. This was not
  in the proposal, which said a check inside the save statement would be enough. Writing the
  tests showed that it was not.
- A role choice in the sharing dialog, a read-only screen for viewers, and role changes that
  are picked up on returning to the window without replacing unsaved edits.
- Usability fixes: the document list stays usable in short windows; demo users are buttons, so
  arrow keys no longer switch user by accident; tab names show the document and user; a new
  document starts with its title selected; keyboard focus is kept in the sharing dialog and
  the narrow-screen menu.

### Problems found and corrected

- **A save could outlive its permission.** If a save had to wait for another transaction on
  the same document, it used the permission from before the wait. The deployed first version
  has the same narrow gap when access is revoked.
- After a downgrade, the header still said "You can edit the content" next to the message that
  access was view only. Found by looking at screenshots.
- The migration test first created its document with new code on the old table, which failed.
  The test was wrong, not the migration.

### Migration and rollback rehearsal

Run locally with the real `v1.0-checkpoint` build and a scratch database, not on Neon:

| Step | Result |
| --- | --- |
| Start the new version while the old one is running | Documents and sharing records identical before and after; all 4 shares became editors |
| Existing session and existing editor on the new version | Still signed in; could save |
| New viewer on the new version | Save refused (403) |
| Return to the old version without the procedure | **The viewer could save.** This is the rollback risk |
| Return to the old version with the procedure | Viewer refused, editor unaffected, sharing works |

### Verification

| Check | Result |
| --- | --- |
| `npm test` | 63 of 63 passed, 13 of them new |
| `npm run test:e2e` | 22 of 22 passed in Chromium, 8 of them new |
| Seven protections removed one at a time (three locks, two viewer checks, the Viewer default, the unsaved-edit guard) | Each removal made at least one test fail |
| Automated accessibility check (axe) on six screens | No violations |

Not verified: Firefox, Safari, real phones and screen readers.

### Review and deployment

- The candidate reported that the Neon backup was complete and that they had reviewed the local
  functionality, then told Claude Code to merge, deploy and verify. They did not list individual
  checks, so none are claimed here.
- Claude Code merged the branch, watched the deployment and ran the live checks listed in
  `DEPLOYMENT.md`. All passed. The last step of its own check script first waited for the wrong
  thing on a narrow screen and was rerun; the application was not at fault.
- No production documents were deleted or changed. One was added: "Role verification test".
- The candidate ended feature development at this point to prepare the demo and submission.

## Design refinement (December 13, 2026)

### Decisions by the candidate

- Judged that the deployed interface looked like an academic project, and asked for one
  timeboxed visual pass in the spirit of professional editors such as Notion and Craft.
- Ruled out gradients, excessive cards, decoration, new dependencies, and any change to the
  backend, permissions, saving or other business logic. Required a tag, a separate branch and a
  review before any merge.

### Proposed and implemented by Claude Code

- Direction: a quiet desk with one sheet of paper. The document is the only white sheet, its
  toolbar is attached to it, and the header with Save stays visible while the text scrolls.
- A welcome workspace that lists recent documents with owner, access and date.
- Sidebar icons that show whether a document is owned, shared for editing or view only, a clear
  selection, and shorter demo notes with a compact warning.
- One muted colour per person wherever they appear, and one message style for every banner.

### Problems found and corrected

- At tablet width the new welcome list hid document titles completely. Found by checking 800 px,
  fixed, and covered by a new test at six widths.
- Sharing controls wrapped unevenly on phones, and long titles were squeezed at tablet width.

### Verification

| Check | Result |
| --- | --- |
| `npm test` | 63 of 63 passed |
| `npm run test:e2e` | 23 of 23 passed in Chromium: the 22 existing tests unedited, and 1 new |
| Automated accessibility check (axe), 17 screens at 1280, 800 and 375 px | No violations |
| Files changed | Interface, tests and documentation only; no server, shared, or dependency files |

Not verified: Firefox, Safari, real phones and screen readers.

## Workspace, templates, search and themes (December 13, 2026)

### Decisions by the candidate

- Reviewed the first design pass in Firefox: cleaner, but still sparse and short of a finished
  product. Supplied a mockup as inspiration, not as a specification.
- Asked for workspace navigation, search, templates, a richer document list and a refined
  editor, then added light and dark themes with a saved choice.
- Required reuse of the existing APIs, no placeholder features, no new dependencies, unchanged
  permissions and saving, and a review before any merge.

### Proposed and implemented by Claude Code

- Home, My documents and Shared with me, with each page's documents listed under it in the
  sidebar, and a back button in the document header that returns to the page you came from.
- Meeting notes and Project brief templates. Their pictures are drawn from the real content.
- Title search, access badges, relative dates, and explanations for empty pages.
- A light and a dark value for every colour token, and a toggle at sign-in and in the sidebar.

### Deliberately left out of the mockup

- **"..." menus, a Templates page and tabs above the list:** they would have been empty or
  repeated the navigation.
- **`.md` and `.docx` import, checklists, links, text colour, highlight and strikethrough:** the
  server accepts only `.txt` and a fixed set of formatting, and the backend was not to change.
- **Pictures of collaborators in the document header:** editors and viewers are not allowed to
  list who has access, so only owners would have seen them.

### Trade-offs

- Search covers titles, not document text.
- Workspace pages have no address of their own, so refreshing one returns to Home. Documents
  keep theirs.

### Problems found and corrected

- The larger title hid its last line on phones. An existing test caught it.
- The document list was cramped just above its tablet layout. Caught by the width test.
- A hovered green button in the dark theme had a contrast of 4.24:1, below the required 4.5:1.

### Verification

| Check | Result |
| --- | --- |
| `npm test` | 69 of 69 passed, 6 of them new |
| `npm run test:e2e` | 30 of 30 passed in Chromium, 7 of them new |
| Existing browser tests | Behaviour checks unchanged. One label was renamed ("Owned by me" is now "My documents"), and the welcome list test expects "Viewer" instead of "View only" |
| Automated accessibility check (axe), both themes, at 1280, 820 and 375 px | No violations in 56 checks |
| Server, shared, saving, editor schema and dependency files | Unchanged |

Claude Code also opened the development build in the installed Firefox 162 and checked sign-in,
the document list, the theme switch and opening a document. The full suite runs in Chromium only.

Not verified: Safari, real phones and screen readers.

### Release

The candidate approved the final design and asked for it to be merged and deployed, with no
further feature development. Claude Code merged it unchanged, compared every live document before
and after, and tested the live site. `DEPLOYMENT.md` has the results.

### Demonstration content

The candidate asked for realistic sample documents and approved the four that Claude Code wrote.
Claude Code created them on the live site and checked all twelve combinations of person and
document: owners, Editors and Viewers had the expected role, Viewers could not save, and people
without access were refused. The company and plans in them are fictional.

The candidate removed the leftover test documents, then recorded and uploaded the walkthrough video.
Claude Code assembled the submission folder.
