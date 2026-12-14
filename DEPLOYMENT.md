# Deployment

Live at <https://scribe-vmtq.onrender.com> since December 13, 2026, on Render's Free plan in Ohio.

One free Render web service and one free Neon PostgreSQL project. Never commit the database
connection string or paste it into a chat, issue or screenshot; enter it only in Render.

## 1. Neon

1. Create a project on the **Free** plan in **AWS US East 2 (Ohio)**. The region cannot be
   changed later. Another region also works; then set the nearest `region` in `render.yaml`
   before step 2.
2. Choose **Connect** and copy the **pooled** connection string (its host contains `-pooler`).
3. Change `sslmode=require` to `sslmode=verify-full`. Both work today and both check the
   certificate, but this form logs no warning and keeps that check in future driver versions.

The result looks like this:

```
postgresql://USER:PASSWORD@ep-NAME-pooler.us-east-2.aws.neon.tech/DATABASE?sslmode=verify-full&channel_binding=require
```

There is no schema to run. The application creates its tables and demo data at startup.

## 2. Render

1. Sign in with GitHub and allow access to only the `draftspace` repository.
2. Choose **New > Blueprint** and **Connect** next to `draftspace`.
3. Enter any Blueprint name and select the `main` branch. Leave the path as `render.yaml`.
4. Paste the connection string as `DATABASE_URL`, without quotes or spaces. The first
   deployment of this project failed because this value was missing.
5. Check that the list shows **one web service, `scribe`, on the Free plan** and nothing
   else. Then choose **Deploy Blueprint**.
6. Wait for `Scribe API listening` in the logs and open the service's `onrender.com` address.

If Render asks for a card for the Blueprint and you do not want to add one, use
**New > Web Service** instead: branch `main`, language Node, region Ohio, the **Free**
compute plan, and the commands, health check path and environment variables from `render.yaml`.

If the deploy fails, read the last lines of the log:

| Message | Cause |
| --- | --- |
| `DATABASE_URL is required` or `must be a postgres:// connection string` | Missing, or pasted with quotes or a `psql` prefix |
| `password authentication failed` | The string was cut off or the password was reset |
| `connection is insecure` | `sslmode` is missing |

Correct it under **Environment**, then choose **Save and deploy**.

## Cost

`render.yaml` creates one web service with `plan: free`. It defines no database, disk,
worker, scheduled job or preview environment. Neon is a separate account on its Free plan.

Charges are possible only if a payment method is on file in Render and the workspace
exceeds its included bandwidth or build minutes. Without a payment method Render suspends
free services or builds instead. The simplest safeguard is not to add a card. With a card,
set a build spend limit in the workspace settings.

Free-plan behaviour to expect:

- Render sleeps after 15 minutes without visitors, and the next visit takes about a minute.
  Open the site shortly before a review.
- Neon sleeps after 5 minutes and wakes when the application connects.
- Every push to `main` redeploys. Put `[skip render]` in the commit message for changes that
  do not affect the application, and avoid other pushes while reviewers use the site.

## 3. Verify a deployment

Use the public address, with Alice in a normal window and Bob in a private window.

- [ ] `/api/health` shows `{"status":"ok","database":"up"}`.
- [ ] The sign-in page shows the shared-demo notice, and the padlock shows HTTPS.
- [ ] **Formatting:** as Alice, create "Deploy check" with a heading, bold, italic,
      underline and both list types. Save and refresh; everything is still there.
- [ ] **Import:** a `.txt` file opens as a new document.
- [ ] **Sharing:** give Bob access as Editor. Bob finds it under "Shared with me", edits and saves.
      Alice refreshes and sees the edit. Bob has no rename or Share control.
- [ ] **Roles:** change Bob to Viewer. When Bob returns to the window it shows "View only",
      with no toolbar or Save button. Change Bob back to Editor for the next check.
- [ ] **Access:** open the document's address as Charlie; it is refused.
- [ ] **Conflict:** edit as both, save Alice, then Bob. Bob gets the conflict message and his
      text stays.
- [ ] **Revoke:** remove Bob's access. When Bob refreshes, the document is refused.
- [ ] **Restart:** in Render choose **Manual Deploy > Restart service**. Afterwards Alice is
      still signed in, "Deploy check" is intact, and Bob still has no access to it.
- [ ] **Wake-up:** leave the site alone for 20 minutes, then open it. It loads after the
      delay with all documents intact.
- [ ] Render shows the service as Free, and its billing page shows no charges.

## Results on the live site (December 13, 2026)

Run by Claude Code against <https://scribe-vmtq.onrender.com> with HTTP requests and an automated Chromium browser.

| Check | Result |
| --- | --- |
| Health | Server and database up |
| HTTPS | `http://` redirects to `https://`; session cookie is `HttpOnly`, `Secure`, `SameSite=Lax` |
| Deployed files | Same compiled files as the local build |
| Document routes without signing in | 401 on each of the four tried |
| Shared-demo notice before sign-in | Shown |
| Create, rename, all formatting, save | Passed; identical after refresh and reopening |
| Import | `.txt` imported as plain text; wrong type, empty and oversized files refused |
| Before sharing | Bob and Charlie refused |
| Sharing | Bob read and edited, and Alice saw the edit; Bob had no rename or Share control |
| Direct API requests bypassing the interface | Bob 403 for renaming and sharing; Charlie 404 for reading, writing, sharing and revoking |
| Version conflict | Second save refused; Bob's text stayed on screen and Alice's version was intact |
| Unsaved changes when switching user | Asked first; nothing lost |
| Revoking access | Bob refused immediately and after a refresh |
| 375 px width | No horizontal overflow; document list opens |
| Persistence across a redeploy, which replaces the running server | Content identical, both users still signed in, Bob still refused, seeded share intact |

The run left two documents in Alice's list, "Deployment check" and "Imported example",
because the application has no delete.

Not verified: waking up after a long idle period, Render's **Restart service** button,
and Render's billing page. The candidate separately tested part of the live site in Firefox;
`AI_WORKFLOW.md` lists exactly what was reported.

### After the upgrade to roles (December 13, 2026, commit `0495a60`)

The candidate reported creating the Neon backup before the merge. Claude Code has no access to
Neon and did not check it. Checks run by Claude Code in the same way as above:

| Check | Result |
| --- | --- |
| Deployment | Succeeded; health up; same compiled files as the local build |
| The five existing documents, compared before and after | Titles, content, versions, owners, dates and shares identical |
| The three existing shares | All became editors |
| Sessions from before the deployment | Still signed in |
| New access | Viewer preselected; Bob could read, with no toolbar, Save or Share |
| Viewer's direct API requests | 403 for saving, renaming, changing own role, revoking and listing access |
| Viewer changed to Editor with the document open | Could edit after returning to the window, without reloading; save succeeded |
| Editor's direct API requests | 403 for renaming and sharing |
| Version conflict | Alice's older copy refused; her edits stayed on screen and Bob's save was intact |
| Editor changed to Viewer with unsaved text | Text kept, save refused with an explanation, then read-only |
| Revoking access | Reading and saving refused immediately (404) |
| Charlie without an invitation | Refused |
| Persistence after a refresh | Content intact |
| Viewer at 375 px width | Read-only, no horizontal overflow |

Returning to the window was simulated with a focus event. The run created one document, "Role
verification test", owned by Alice with Bob as Editor and Charlie as Viewer. Rolling back was
rehearsed locally but not on the live site.

### After the final design (December 13, 2026, commit `bc75bcd`)

An interface-only release: no server, database or dependency change. Run by Claude Code with an
automated Chromium browser and direct API requests:

| Check | Result |
| --- | --- |
| Deployment | Succeeded; health up; same compiled files as the local build |
| The six existing documents, compared before and after | Titles, content, versions, owners, dates and shares identical |
| Sessions from before the deployment | Still signed in |
| Meeting notes template | Created an editable document; title, headings and text intact after a refresh |
| Back button with unsaved edits | Asked first, then saved |
| My documents, Shared with me, title search | Passed; Bob could not find a document that was not shared with him |
| Access before sharing | Bob and Charlie refused (404) |
| Viewer | Read-only in the interface; direct save refused (403) and the stored version unchanged |
| Editor | Could save; could not list who has access (403) |
| Version conflict | Alice's older copy refused; Bob's save intact |
| Revoking access | Refused at once (404) |
| Unsupported file (`.pdf`) | Refused with an explanation |
| Themes | System dark theme followed; the chosen theme survived a refresh |
| 375 px width | No horizontal overflow; menu and navigation work |

The first attempt at the direct Viewer save used the wrong HTTP method, a mistake in the check
itself; the result above is from the corrected request. A successful `.txt` import was not
repeated on the live site for this release. The run created one document, "Final release
check", owned by Alice and shared with nobody.

The candidate later removed the test documents from all three runs with the steps in section 4.
Claude Code confirmed that their addresses no longer open and that the other documents are intact.

## 4. Remove specific test documents

The application has no delete, so the operator does this in Neon's **SQL Editor**, with the
production branch and database selected. Never reset the database or drop tables for this.

**Step 1.** List the documents. This changes nothing. A document's id is also the last part
of its address, `/d/<id>`.

```sql
SELECT d.id, d.title, u.username AS owner, d.created_at
FROM documents d JOIN users u ON u.id = d.owner_id
ORDER BY d.created_at DESC;
```

**Step 2.** Delete only the ids you chose. For several, separate them with commas:
`IN ('first-id', 'second-id')`.

```sql
DELETE FROM documents
WHERE id IN ('PASTE-ID-HERE')
  AND id <> '00000000-0000-4000-8000-000000000101'
RETURNING id, title;
```

- **This is permanent.** Compare each id with step 1 before running it.
- Use ids, not titles: titles such as "Untitled document" can repeat.
- The last condition protects "Welcome to Scribe" even if its id is pasted by mistake.
- The result lists exactly what was removed. Sharing records for those documents go with
  them; users, sessions and other documents are not affected.
- Anyone editing a deleted document sees that they no longer have access, and can save their
  text as a copy.

## 5. Upgrade to viewer and editor roles

The first start of this version adds a `role` column to `document_shares`. Existing shares
become editors, as they were before. Documents, users and sessions are not touched.

1. **Back up first.** In Neon, create a branch of the production branch, for example
   `before-viewer-role`. Do not merge or deploy before it exists.
2. Merge to `main`. Render builds and starts the new version; the column is added at startup.
3. Check `/api/health`, then the **Sharing** and **Roles** items in section 3.

## 6. Roll back

**To undo only the final design,** roll back in Render to the deploy of commit `0495a60`. It has
the same database structure and permissions, so no database step is needed. Then do step 5.

The rest of this section is for going back to before roles.

**Risk: the previous version (`v1.0-checkpoint`) ignores roles, so every viewer could edit.**
The steps below remove viewers' access first. Prefer fixing the problem in a new version when
there is time.

1. In Neon's **SQL Editor**, list the viewers, so that they can be invited again later:

   ```sql
   SELECT d.id, d.title, u.username
   FROM document_shares s
   JOIN documents d ON d.id = s.document_id
   JOIN users u ON u.id = s.user_id
   WHERE s.role = 'viewer';
   ```

2. Remove only the viewers' access. Documents, owners and editors are not affected.

   ```sql
   DELETE FROM document_shares WHERE role = 'viewer' RETURNING document_id, user_id;
   ```

3. In Render, roll back to the last deploy from before roles.
4. When it is live, run step 2 again, in case someone added a viewer in between.
5. Check whether Render has turned automatic deploys off, and keep them off until `main` is
   fixed, so that a push does not bring the faulty version back.

Leave the `role` column in place: the previous version works with it, and dropping it would
lose who was a viewer if the new version returns. Restoring the Neon backup is a last resort,
because it also discards every change made after the backup.
