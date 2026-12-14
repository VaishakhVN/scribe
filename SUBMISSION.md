# Submission

Draft. The application is complete and deployed; the video and the Drive folder remain.

| Item | Status |
| --- | --- |
| Source code | Milestones 1 to 3 |
| Live deployment URL | <https://scribe-vmtq.onrender.com> |
| Walkthrough video (3 to 5 minutes) | Not recorded |
| Public Google Drive folder | Not created |

## Requirements

| Requirement | Status | Evidence |
| --- | --- | --- |
| Create, rename, edit, save, reopen | Done | `e2e/workspace.spec.ts` |
| Bold, italic, underline, headings, lists | Done | `e2e/workspace.spec.ts`, `tests/editor-contract.test.ts` |
| File upload (`.txt` import) | Done | `tests/import.test.ts`, browser test |
| Ownership and sharing | Done | `tests/documents.test.ts`, browser test |
| Owned and shared documents shown separately | Done | Browser test |
| Persistence | Done | Browser tests reload the page |
| Validation and error handling | Done | API and browser tests |
| Automated tests | Done | 63 API and contract tests, 22 browser tests |
| Optional: role-based sharing (Viewer and Editor) | Built and tested on the `viewer-editor-roles` branch; not deployed | `tests/roles.test.ts`, browser tests |
| Public deployment | Done | Results in `DEPLOYMENT.md` |
| Setup and architecture documentation | Done | `README.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md` |

## Screenshots

| | |
| --- | --- |
| [Editor](docs/screenshots/editor.png) | [Sharing](docs/screenshots/share.png) |
| [Document shared with Bob](docs/screenshots/shared-with-me.png) | [Version conflict](docs/screenshots/conflict.png) |
| [Charlie denied access](docs/screenshots/no-access.png) | [Sign-in](docs/screenshots/sign-in.png) |
| [What a viewer sees](docs/screenshots/viewer.png) | |
| [Narrow screen](docs/screenshots/mobile-editor.png) | [Narrow screen, document list](docs/screenshots/mobile-menu.png) |

## Known limitations

- Demo authentication: anyone can act as any demo user, so a public deployment is a
  shared sandbox where visitors see and change each other's documents.
- No deletion, real-time editing, comments or version history.
- Browser tests cover Chromium only.

## Reviewer instructions

Open <https://scribe-vmtq.onrender.com> and choose a demo user; no password is needed. The first
visit may take about a minute. "Try it" in [README.md](README.md) is a six-step tour that
covers sharing, roles, access control and conflicts.
