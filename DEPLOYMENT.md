# Deployment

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
4. Paste the connection string as `DATABASE_URL`, without quotes or spaces.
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
- Every push to `main` redeploys. Avoid pushing while reviewers are using the site.

## 3. Verify the deployment

Use the public address, with Alice in a normal window and Bob in a private window.

- [ ] `/api/health` shows `{"status":"ok","database":"up"}`.
- [ ] The sign-in page shows the shared-demo notice, and the padlock shows HTTPS.
- [ ] **Formatting:** as Alice, create "Deploy check" with a heading, bold, italic,
      underline and both list types. Save and refresh; everything is still there.
- [ ] **Import:** a `.txt` file opens as a new document.
- [ ] **Sharing:** give Bob access. Bob finds it under "Shared with me", edits and saves.
      Alice refreshes and sees the edit. Bob has no rename or Share control.
- [ ] **Access:** open the document's address as Charlie; it is refused.
- [ ] **Conflict:** edit as both, save Alice, then Bob. Bob gets the conflict message and his
      text stays.
- [ ] **Revoke:** remove Bob's access. When Bob refreshes, the document is refused.
- [ ] **Restart:** in Render choose **Manual Deploy > Restart service**. Afterwards Alice is
      still signed in, "Deploy check" is intact, and Bob still has no access to it.
- [ ] **Wake-up:** leave the site alone for 20 minutes, then open it. It loads after the
      delay with all documents intact.
- [ ] Render shows the service as Free, and its billing page shows no charges.
