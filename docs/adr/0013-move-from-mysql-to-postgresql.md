# ADR 0013: Move from MySQL to PostgreSQL

- Status: Accepted (supersedes the database choice in ADR 0001 and ADR 0002)
- Date: 2026-11-29

## Context

Production will run on hosted services (Vercel for the web app, Render for the API, ADR 0012), and
the database needs a free managed host. Aiven retired its free MySQL plan; its cheapest MySQL is a
paid Developer tier. Aiven's free plan now covers PostgreSQL. The owner chose PostgreSQL over paying
for MySQL. No production database existed yet, so nothing had to be migrated, only rebuilt.

**Update, same day:** Aiven's free Postgres turned out to power off when idle and stay off until
switched on by hand, and the API sleeping on Render's free plan makes it look idle. Production uses
**Neon's free plan in Singapore** instead: it sleeps when idle but wakes by itself on the next query,
and sits next to Render's Singapore region (ADR 0012).

## Decision

- **PostgreSQL 17** everywhere: Docker Compose locally, Testcontainers in integration tests, CI, and
  Neon in production. Prisma 7 talks to it through `@prisma/adapter-pg` and `pg`, which replace
  the MariaDB adapter.
- **One baseline migration replaces the four MySQL migrations.** They had only ever run on
  development and test databases, so rewriting history is safe here; the append-only rule applies
  from this baseline on.
- **Behaviour MySQL gave for free is now explicit:**
  - Emails and category and metric names use `citext`, so "Asha@x.com" and "asha@x.com" are one
    account and "Food" and "food" one category, for uniqueness and sorting alike. Unlike MySQL's
    `utf8mb4_unicode_ci`, `citext` does not ignore accents: "Cafe" and "Café" are different names.
  - Postgres has no unsigned types, so amounts, minutes, board positions and failed attempts have
    `CHECK (… >= 0)` constraints, and the old `VARCHAR` length limits on `citext` columns are
    `CHECK (char_length(…) <= n)`.
- **IDs stay `CHAR(36)` text**, not the native `uuid` type, so a malformed id or cursor reaches the
  service as text and becomes a 404 or 400, never a database cast error.
- **Unchanged and verified:** `SELECT … FOR UPDATE` on the user's row still serializes board moves
  (ADR 0009), enums still sort by declared order (Pending, Ongoing, Done), `READ COMMITTED` is kept
  explicitly (ADR 0005), and Prisma error codes are the same.
- **TLS for hosted databases:** `DATABASE_TLS=true` uses TLS verified against the system's trusted
  CAs (Neon). `DATABASE_CA_CERT` (a provider's own CA, such as Aiven's) also turns it on. TLS is
  decided only by these settings, never by `sslmode` in the URL, so a URL cannot weaken it. Local
  Docker runs without it. The connect timeout is 10 seconds so a sleeping database can wake.
- **Local port:** Compose publishes `POSTGRES_PORT` (5432 by default); use another port where a
  locally installed Postgres already holds 5432.

## Consequences

- The full suite passed on PostgreSQL before this change was accepted: 375 API tests (including
  concurrency, locking and the new constraints), 193 web tests and 47 browser tests, plus the
  production image against Postgres.
- Developers must recreate their local database (see the README); the old MySQL volume can be
  removed. Backups use `pg_dump` instead of `mysqldump`.
- Accent-insensitive name matching is gone. If it is ever wanted, a nondeterministic ICU collation
  can replace `citext`.
