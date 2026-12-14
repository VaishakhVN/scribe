# Submission

The application is complete, deployed and verified, and development has ended.

| Item | Status |
| --- | --- |
| Source code | Complete: Milestones 1 to 3, Viewer and Editor roles as the one optional feature, and a final design pass. The GitHub repository is private, so reviewers need `scribe-source.zip` in the Drive folder |
| Live deployment URL | <https://scribe-vmtq.onrender.com> |
| Reviewer instructions | [REVIEWER_GUIDE.md](REVIEWER_GUIDE.md) |
| Documentation | `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `DEPLOYMENT.md` |
| Walkthrough video | <https://youtu.be/y_wWyKpj2wQ> (about 6 minutes) |
| Google Drive folder | Holds this document, the source ZIP, the documentation, the screenshots and the video link. Its address is given in the assessment portal |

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
| Automated tests | Done | 69 API, contract and unit tests, 30 browser tests |
| Optional: role-based sharing (Viewer and Editor) | Done | `tests/roles.test.ts`, browser tests, live results in `DEPLOYMENT.md` |
| Public deployment | Done | Results in `DEPLOYMENT.md` |
| Setup and architecture documentation | Done | `README.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md` |

## Screenshots

| | |
| --- | --- |
| [Editor](docs/screenshots/editor.png) | [Sharing](docs/screenshots/share.png) |
| [Document shared with Bob](docs/screenshots/shared-with-me.png) | [Version conflict](docs/screenshots/conflict.png) |
| [Charlie denied access](docs/screenshots/no-access.png) | [Sign-in](docs/screenshots/sign-in.png) |
| [What a viewer sees](docs/screenshots/viewer.png) | [Workspace](docs/screenshots/welcome.png), [dark theme](docs/screenshots/dark.png) |
| [Narrow screen](docs/screenshots/mobile-editor.png) | [Narrow screen, document list](docs/screenshots/mobile-menu.png) |

## Known limitations

- Demo authentication: anyone can act as any demo user, so a public deployment is a
  shared sandbox where visitors see and change each other's documents.
- No deletion, real-time editing, comments or version history.
- An open document picks up a changed role when its window regains focus, not instantly. The
  server applies the change at once.
- Search covers document titles, not their text.
- The automated browser tests run in Chromium only. `AI_WORKFLOW.md` lists what was checked in
  Firefox.

## Reviewer instructions

Open <https://scribe-vmtq.onrender.com> and choose a demo user; no password is needed. The first
visit may take about a minute. [REVIEWER_GUIDE.md](REVIEWER_GUIDE.md) has a five-minute tour and
points to the relevant code.
