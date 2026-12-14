# Reviewer guide

**Scribe** is a lightweight collaborative document editor.

- **Live application:** <https://scribe-vmtq.onrender.com>. Choose a demo user; no password is
  needed. The first visit can take about a minute while the free server starts.
- **Walkthrough video:** <https://youtu.be/y_wWyKpj2wQ>
- **Source code:** `scribe-source.zip` in the submission folder.

The live site is a shared sandbox: every visitor can act as any demo user and change these
documents. Please do not enter private information.

## Sample documents

Five documents on the live site show every combination of access. The company in them is
fictional. Other visitors may have changed them since.

| Document | Alice | Bob | Charlie |
| --- | --- | --- | --- |
| Spring launch plan | Owner | Editor | Viewer |
| Customer interview findings | Viewer | Owner | Editor |
| Weekly team meeting | Editor | Viewer | Owner |
| Launch announcement draft | Owner | No access | No access |
| Welcome to Scribe | Owner | Editor | No access |

A local installation starts with "Welcome to Scribe" only.

## Five-minute tour

1. **Create.** As **Alice**, choose **Meeting notes** on Home. Rename it, format some text and
   press **Save** or Ctrl+S. Refresh: everything is still there.
2. **Share.** Choose **Share** and give Bob access. **Viewer** is preselected.
3. **View only.** Open the app in a private window as **Bob**. The document is under "Shared with
   me", with no toolbar and no Save button.
4. **Edit.** As Alice, change Bob to **Editor**. Return to Bob's window: Bob can now edit and
   save, but not rename or share.
5. **Conflict.** Edit as both. Save one, then the other: the second save is refused and that
   person's text stays on screen.
6. **No access.** Copy the document's address. As **Charlie**, open it: access is refused.

Also worth trying: importing a `.txt` file, searching by title, and the dark theme.

## Where to look in the code

| Question | File |
| --- | --- |
| How are permissions enforced? | `src/server/documents.ts`, tests in `tests/roles.test.ts` |
| How are lost updates prevented? | `src/server/documents.ts`, `src/client/useDocumentDraft.ts` |
| What content does the server accept? | `src/server/validation.ts`, `tests/editor-contract.test.ts` |
| What was decided, and why? | [ARCHITECTURE.md](ARCHITECTURE.md) |
| How was AI used, corrected and checked? | [AI_WORKFLOW.md](AI_WORKFLOW.md) |

To run it locally, follow [README.md](README.md). It needs Node.js 22.12+ and Docker.

## Deliberate limits

- Demo users replace real authentication.
- No simultaneous editing, comments, version history or deletion.
- Import accepts `.txt` only, and search covers titles only.
