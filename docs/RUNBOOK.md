# Production runbook

How Meridian runs in production, how to set it up the first time, and what to do day to day.
Decisions and their reasons are in [ADR 0012](adr/0012-hosted-deployment.md).

```
browser ──HTTPS──> Vercel: web app (your domain, DNS in Cloudflare)
                     └─ /v1/* with the origin secret ──HTTPS──> Render: API (Docker)
                                                                  └─ TLS ──> Neon: Postgres
Brevo sends the sign-up and reset emails. GitHub Actions deploys and backs up.
```

Everything runs in **Singapore**: Vercel `sin1`, Render Singapore, Neon AWS Asia Pacific 1.

**Golden rule:** secrets go straight from a dashboard or terminal into another dashboard or GitHub.
Never paste them into chats, issues, commits or screenshots.

## First-time setup

Do the steps in order; later steps need values from earlier ones. Keep a private note (a password
manager is ideal) of each value as you create it. Replace `meridian.example.com` with your domain.

### 1. Generate the app secrets

On your own computer, run this three times and save each result:

```bash
openssl rand -base64 48
```

They become `ACCESS_TOKEN_SECRET`, `CODE_HASH_SECRET` and `ORIGIN_SECRET`. Use three different
values.

### 2. Generate the backup key

Backups are encrypted to a key only you hold. Install [age](https://github.com/FiloSottile/age)
(`sudo apt install age` on Ubuntu, `brew install age` on macOS), then:

```bash
age-keygen -o meridian-backup-key.txt
```

- The line starting `age1…` that it prints is the **public key**. It goes to GitHub in step 7.
- `meridian-backup-key.txt` is the **private key**. Keep it in your password manager and one
  offline copy (a USB stick). **Without it no backup can ever be read.** Never upload it anywhere.

### 3. Neon (database)

1. Create the project: name `meridian`, region **AWS Asia Pacific 1 (Singapore)**, Postgres
   version **17**, service **Postgres database** only. Neon may pre-select a newer version, so
   change it on purpose: the backup's `pg_dump` is 17 and refuses to dump a newer server, and a
   project's version cannot be changed after it is created.
2. Open **Connect**, turn **Connection pooling off** (the direct connection), and copy the
   connection string. This is `DATABASE_URL`. It already includes `sslmode=require`.
3. If the first deploy's **Apply database migrations** step fails with an error mentioning
   `channel_binding`, remove `&channel_binding=require` from the GitHub `DATABASE_URL` secret and
   run the deploy again. The API itself ignores URL parameters, so Render needs no change.

### 4. Brevo (email)

1. Create an account. Under **Senders, domains and dedicated IPs → Domains**, add
   `mail.meridian.example.com`: an email-only name, **not** the website's name. Brevo puts a
   verification TXT record on the name it authenticates, and the website's name needs a CNAME
   (step 6), which DNS does not allow next to any other record.
2. When Brevo asks how to set up the domain, choose **Individual DNS records**, not the NS
   "Brevo-managed" option, which hands the name's DNS to Brevo. Skip the optional branded subdomain
   (the emails have no links). **Automatic** adding through Cloudflare is fine: check every record
   ends in `mail.meridian`, has no MX, and is **DNS only** (grey cloud) before approving.
3. Under **Senders**, add `Meridian <no-reply@mail.meridian.example.com>`.
4. Under **SMTP & API → API keys**, create a key named `meridian-api` with access **Restricted** and
   only **Transactional email: All**, expiring in **1 year**. This is `BREVO_API_KEY`. Set a
   calendar reminder before it expires (see
   [Sign-up or reset emails stop arriving](#sign-up-or-reset-emails-stop-arriving)).

### 5. Render (API)

1. **New → Web Service**, connect the GitHub repository.
2. Settings:

   | Setting           | Value                                                                            |
   | ----------------- | -------------------------------------------------------------------------------- |
   | Name              | `meridian-api` (its URL becomes `https://meridian-api.onrender.com`, or similar) |
   | Region            | **Singapore**                                                                    |
   | Branch            | `main`                                                                           |
   | Runtime           | **Docker**                                                                       |
   | Dockerfile path   | `apps/api/Dockerfile`                                                            |
   | Docker context    | `.` (the repository root)                                                        |
   | Instance type     | **Free**                                                                         |
   | Health check path | `/healthz`                                                                       |
   | Auto-Deploy       | **Off** (deploys come from the GitHub button)                                    |

3. **Environment** variables:

   | Name                   | Value                                                  |
   | ---------------------- | ------------------------------------------------------ |
   | `NODE_ENV`             | `production`                                           |
   | `DATABASE_URL`         | the Neon connection string (step 3)                    |
   | `DATABASE_TLS`         | `true`                                                 |
   | `ACCESS_TOKEN_SECRET`  | secret 1 (step 1)                                      |
   | `CODE_HASH_SECRET`     | secret 2 (step 1)                                      |
   | `ORIGIN_SECRET`        | secret 3 (step 1)                                      |
   | `CORS_ALLOWED_ORIGINS` | `https://meridian.example.com`                         |
   | `EMAIL_TRANSPORT`      | `brevo-api`                                            |
   | `BREVO_API_KEY`        | from step 4                                            |
   | `EMAIL_FROM`           | `Meridian <no-reply@mail.meridian.example.com>`        |
   | `EMAIL_LOGO_URL`       | `https://meridian.example.com/brand/meridian-mark.png` |

   Leave `PORT` unset; Render sets it. The API refuses to start if a required value is missing or
   invalid, and its log names the variable.

4. Create the service and let the first deploy finish, then open
   `https://<your-service>.onrender.com/readyz`. `{"status":"ok"}` means it reaches Neon.
5. Note the service ID (`srv-…`, in the URL of the service's dashboard page) and create an API key
   under **Account settings → API keys**. These are `RENDER_SERVICE_ID` and `RENDER_API_KEY`.

### 6. Vercel (web app)

1. **Add New → Project**, import the repository.
2. Settings: **Root Directory** `apps/web` (keep "Include files outside the root directory" on),
   framework **Next.js**. The region (Singapore) and "no automatic deploys" come from
   `apps/web/vercel.json`.
3. **Environment Variables** for **Production**:

   | Name               | Value                                     |
   | ------------------ | ----------------------------------------- |
   | `API_INTERNAL_URL` | `https://<your-service>.onrender.com`     |
   | `ORIGIN_SECRET`    | secret 3, **the same value as on Render** |
   | `SITE_URL`         | `https://meridian.example.com`            |
   | `CONTACT_EMAIL`    | an address of yours that may be public    |

   `SITE_URL` is your public address, for the sitemap and shared links. Without it, search engines
   are asked to stay away. Once the site is live, add it to
   [Google Search Console](https://search.google.com/search-console) and submit `/sitemap.xml`.

   `CONTACT_EMAIL` is shown on `/privacy` and `/delete-account`, for questions about personal data.
   It is read when the site is built, so a change needs a new deploy. Google Play asks for it
   ([docs/store](store/README.md)).

   Keep the first two marked **Sensitive** (the default). Only Vercel's build servers can read sensitive
   values, which is why the deploy workflow has Vercel build the app instead of building it in
   GitHub Actions.

4. **Settings → Domains**: add `meridian.example.com`. Add the DNS record Vercel shows in Cloudflare
   as **DNS only** (grey cloud), because Cloudflare's proxy in front of Vercel can break certificate
   renewal. Use the project-specific **CNAME** Vercel shows; Vercel checks for that exact value.
   It works because Brevo's records live under `mail.meridian` (step 4).
5. Note the **Project ID** (Project → Settings → General) and your **Team ID** (Team → Settings →
   General). Create a token under **Account Settings → Tokens**. These are `VERCEL_PROJECT_ID`,
   `VERCEL_ORG_ID` and `VERCEL_TOKEN`.

### 7. GitHub secrets and variables

In the repository: **Settings → Secrets and variables → Actions**.

**Secrets** (hidden, even from logs):

| Name                | Value                  |
| ------------------- | ---------------------- |
| `DATABASE_URL`      | Neon connection string |
| `RENDER_API_KEY`    | from step 5            |
| `RENDER_SERVICE_ID` | from step 5            |
| `VERCEL_TOKEN`      | from step 6            |
| `VERCEL_ORG_ID`     | from step 6            |
| `VERCEL_PROJECT_ID` | from step 6            |

**Variables** (not secret):

| Name                   | Value                                 |
| ---------------------- | ------------------------------------- |
| `API_PUBLIC_URL`       | `https://<your-service>.onrender.com` |
| `WEB_URL`              | `https://meridian.example.com`        |
| `BACKUP_AGE_RECIPIENT` | the `age1…` public key from step 2    |

### 8. First deploy

1. Push `main` and wait for **CI** to pass (all jobs green).
2. **Actions → Deploy production → Run workflow**, keep `main`, and run it.
3. It applies the database migrations, deploys the API, waits for `/readyz`, deploys the web app,
   and finally checks the login page, the proxy (401) and that the API refuses direct calls (403).
4. Open your domain, sign up, and check that the code email arrives.
5. **Actions → Back up the database → Run workflow** once, and download the artifact to confirm a
   backup works (see [Restore a backup](#restore-a-backup)).

### 9. Keep the API awake

Render's free plan sleeps after about 15 idle minutes (ADR 0024).

1. Sign up at [cron-job.org](https://cron-job.org) and choose **Create cronjob**.
2. URL: `https://<your-service>.onrender.com/healthz`. Use **`/healthz`, not `/readyz`**:
   `/readyz` queries Neon and would use up its free compute-hours.
3. Schedule: **every 5 minutes**. Turn on failure notifications if you want an email when the API is
   down.
4. Save, wait for the first run, and check that its history shows status **200**.

## Day to day

### Deploy

**Actions → Deploy production → Run workflow** with `main` (or a tag or commit). It refuses any
commit whose CI did not pass. Only one deploy runs at a time.

### Roll back

Run **Deploy production** with the last good commit's SHA (from the commit list on GitHub).
Database migrations are not undone, which is why every migration must keep the previous version of
the API working: add columns and tables first, and remove old ones only in a later release.

### First visit after a quiet spell is slow

Render's free API sleeps after about 15 idle minutes and takes up to a minute to wake; Neon wakes
in about a second on top. The cron-job.org ping (step 9) keeps the API awake, so a long wait means
the ping has stopped: check the job's history on cron-job.org. Neon still sleeps by design, which
adds only about a second.

### Install it on your phone

- **Android (Chrome):** open the site, then the menu → **Install app**.
- **iPhone (Safari):** open the site, then **Share → Add to Home Screen**.

It opens full screen on Today. Without a connection it shows the data saved on the phone: whatever
was last loaded, kept for 7 days without use. Logging out removes the saved data (ADR 0025).

Changes on Today and Money made offline wait on the phone, marked "Waiting to send", and go in
order once it is back online. Other screens need a connection. If the server refuses one (for
example, its category was deleted meanwhile), a notice says which and why. Logging out with changes
still waiting asks first, because it deletes them.

Deploying a change to the API contract drops the data saved on phones, unsent changes included.
Before such a deploy, open the app online on your phone so nothing is waiting.

A deploy reaches the installed app on its next visit, as it does for the website. The app downloads
the new files in the background, about 1.3 MB.

### Logs

- API: Render → the service → **Logs** (one JSON line per request, with a request ID).
- Web app: Vercel → the project → **Logs**.
- Deploys and backups: GitHub → **Actions**.

### `/readyz` fails or the app shows "could not load"

1. Open `https://<your-service>.onrender.com/readyz`. If it answers 503, the API cannot reach the
   database.
2. Check the Neon console: is the project there, and is the monthly compute or 1 GB storage limit
   used up?
3. Check the Render logs for a connection error. A changed Neon password means updating
   `DATABASE_URL` on Render and in GitHub.

### Sign-up or reset emails stop arriving

Brevo API keys expire after **one year** (the longest Brevo offers) and also after **90 days
without use**. Meridian only emails on sign-up and password reset, so a quiet spell can expire the
key. The Render logs then show `Brevo rejected the email: HTTP 401`.

1. In Brevo, **SMTP & API → API Keys → Generate a new API key**: access **Restricted**, only
   **Transactional email: All**.
2. On Render, set `BREVO_API_KEY` to the new key (Render restarts the API by itself).
3. Delete the old key in Brevo.

Keep a calendar reminder for a week before the key's expiry date.

### Every API call answers 403

The origin secret differs between Vercel and Render. Set the same `ORIGIN_SECRET` in both, then run
**Deploy production** so both pick it up.

### Rotate a secret

Generate a new value (`openssl rand -base64 48`), update it where it lives, then run
**Deploy production**.

- `ORIGIN_SECRET`: update Render and Vercel together; calls fail with 403 until both are deployed.
- `ACCESS_TOKEN_SECRET`: everyone is logged out once; they log in again.
- `CODE_HASH_SECRET`: codes already emailed stop working; people ask for a new one.
- `DATABASE_URL`, `BREVO_API_KEY`: update Render (and GitHub for `DATABASE_URL`).
- A leaked GitHub, Render or Vercel token: revoke it in that service first, then create a new one.

## Backups

**Actions → Back up the database** runs every night (02:15 Nepal time). Each run dumps the
database, checks the dump can be read, encrypts it to your public key, and keeps it as an artifact
for 90 days. Neon can also restore the database to a recent point in time from its console, which
is the quickest fix for a mistake made in the last few hours.

GitHub turns off scheduled workflows in a repository with no activity for 60 days. If that happens,
GitHub emails you; re-enable the workflow in the Actions tab.

**Deleted accounts stay in backups until the backups expire** (up to 90 days), and the delete screen
tells users so (ADR 0017). Restoring a backup brings back every account deleted since it was taken.
After a restore, delete those accounts again (Settings cannot, because their owners have left):
`DELETE FROM "User" WHERE email IN (...);` removes each with all its data.

### Restore a backup

1. Download the artifact from the backup run you want and unzip it to get `meridian-….dump.age`.
2. Practise first on a local database (Docker running, `pnpm db:up`):

   ```bash
   DATABASE_URL=postgresql://meridian:change-me@127.0.0.1:5432/meridian \
     scripts/backup/restore.sh meridian-….dump.age meridian-backup-key.txt --replace-all-data
   ```

   Use the user, password and port from your root `.env`.

3. To restore production, use the Neon connection string as `DATABASE_URL`. This replaces all
   production data with the backup. Consider creating a Neon branch first, so the current state is
   kept.

Practise a restore every few months; a backup that has never been restored is only a hope.

## Moving to a VPS later

The API image is already portable. A move needs a web-app Dockerfile, a production Compose file
with Postgres and a TLS proxy (such as Caddy), and the same environment variables. Restore the
latest backup into the new database, switch DNS in Cloudflare, and keep `ORIGIN_SECRET` so the API
still only accepts the web app.
