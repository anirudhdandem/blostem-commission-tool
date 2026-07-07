# Blostem Commission Tool

Internal dashboard for managing FD commission rates across NBFCs (Shriram, Mahindra, Bajaj)
and Banks (Unity, Suryoday, Shivalik, South Indian, IndusInd), with versioning, diffing,
partner pass-on analytics and CSV export.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll be redirected to the login page.

- **Only `@blostem.com` emails can create an account** (self sign-up, min 8-char password).
- Login is protected by **email OTP (2FA)**: after entering your password, a 6-digit code
  is sent to your email and must be entered to get a session.

### Email (OTP) setup

Configure SMTP in `.env.local`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourname@blostem.com
SMTP_PASS=<app password>
SMTP_FROM="Blostem Commission Tool <no-reply@blostem.com>"
```

**While SMTP is empty, the OTP code is printed in the terminal running `npm run dev`**,
so you can log in during development. Also change `AUTH_SECRET` to a long random string
before deploying.

## Deploying to Vercel

Locally the app uses a plain SQLite file (`data/commission.db`) with no configuration.
On Vercel the filesystem is ephemeral, so point the app at a hosted
[Turso](https://turso.tech) database (SQLite-compatible, free tier available):

1. Create a database: `turso db create blostem-commission`, then get its URL
   (`turso db show blostem-commission --url`) and an auth token
   (`turso db tokens create blostem-commission`).
2. (Optional) Copy your existing local history into it:
   ```bash
   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... node scripts/migrate-to-turso.mjs
   ```
   If you skip this, the remote database is created and seeded from the template
   automatically on first use.
3. In the Vercel project settings, add the environment variables:
   `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_SECRET` (long random string),
   and the `SMTP_*` variables above (required in production so OTP emails send).
4. Deploy. No other changes needed — when `TURSO_DATABASE_URL` is unset
   (e.g. local dev), the app falls back to the local file automatically.

## What's inside

| Page | What it does |
|---|---|
| **Rate Card** (`/`) | The fixed template (tenures × partners per issuer) showing the latest rates. Edit mode lets you change actual rates, apply a **bulk pass-on %** (partner rate = pass-on % × actual, capped at Max Allowed) to one issuer or all, and fine-tune any single cell. Saving creates a **new version** stamped with date and editor. Colour indicators show how much of each actual is passed on. |
| **Version History** (`/versions`) | Every saved version **grouped by month**, with date, author, note and change count. Select any two versions to see a **cell-by-cell diff** (old → new). Each version's rates CSV and overview CSV can be downloaded. |
| **Issuer Analytics** (`/analytics`) | Per-NBFC/bank view: average pass-on, share retained by Blostem, highest/lowest pass-on partner, per-partner summary with meters, and a pass-on matrix by tenure. |
| **Full Overview** (`/overview`) | Issuer · actual rate · partner rate · difference · pass-on % for every combination, filterable by issuer/partner, downloadable as CSV. |

**CSV downloads** keep the exact layout of the original `Commission Tool - NBFCs.csv`
(with a Banks section appended in the same shape).

### Colour legend (pass-on of actual)

- Green — under 70 % passed on (healthy margin retained)
- Amber — 70–85 %
- Orange — 85–95 %
- Red — 95 % and above
- Red outline ⚠ — **over 100 %** (partner rate exceeds the actual — loss-making)

## Architecture

- **Next.js 15** (App Router) + **SQLite via `@libsql/client`** — a local file
  (`data/commission.db`) in development, or a hosted Turso database when
  `TURSO_DATABASE_URL` is set. Created and seeded automatically on first run
  from the fixed template in `src/lib/template.js`.
- Versions are stored as full snapshots; diffs are computed cell-by-cell on demand.
- Auth: bcrypt password hashes, single-use 6-digit OTPs (10-min expiry, 5 attempts),
  signed JWT session cookie (7 days), domain-gated registration, middleware-protected
  routes and APIs.

```
src/lib/        template.js (fixed rates template) · db.js · auth.js · mailer.js · csv.js · diff.js
src/app/        page.js (rate card) · versions/ · analytics/ · overview/ · login/
src/app/api/    auth/ (register, login, verify, logout, me) · versions/ (list, save, diff, csv, overview)
```

To change the allowed login domain, set `ALLOWED_DOMAIN` in `.env.local`.
To reset all data (users + versions), stop the server and delete `data/commission.db*`.
