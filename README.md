# Meridian

A personal life tracker for activities, gym workouts, money, plans, projects and metrics, with weekly,
monthly and yearly insights across all of them.
It is built as a single-user tool on a multi-user-ready foundation.

The full spec and phase plan live in [docs/BUILD_PROMPT.md](docs/BUILD_PROMPT.md).
Working rules for contributors (human or AI) are in [CLAUDE.md](CLAUDE.md).

## Prerequisites

- Node.js 22.13 or later (`nvm use` reads `.nvmrc`)
- pnpm 12 (`corepack enable` picks up the version from `package.json`)
- Docker with Compose v2 or later (also needed for integration tests, which use Testcontainers)

## First-time setup

```bash
pnpm install                          # also installs git hooks and generates types
cp .env.example .env                  # Postgres credentials for Docker Compose
cp apps/api/.env.example apps/api/.env  # API settings; DATABASE_URL must match the root .env
openssl rand -base64 48               # paste as ACCESS_TOKEN_SECRET in apps/api/.env
openssl rand -base64 48               # paste as CODE_HASH_SECRET in apps/api/.env
cp apps/web/.env.example apps/web/.env  # where the web app forwards /v1 calls
pnpm db:up                            # start Postgres 17 and Mailpit, wait until healthy
pnpm db:deploy                        # apply database migrations
pnpm db:seed                          # optional: demo user demo@meridian.local
pnpm dev                              # web on :3000, API on :4000
```

The demo user's password is `SEED_DEMO_PASSWORD` from `apps/api/.env`.

Check that it works:

- <http://localhost:3000> sends you to log in. Log in as the demo user or create an account.
- Sign-up and password-reset emails (with their 6-digit codes) appear in Mailpit at
  <http://localhost:8025>. Nothing is sent to real inboxes in development.
- `curl localhost:4000/healthz` returns `{"status":"ok"}` (the process is up).
- `curl localhost:4000/readyz` returns `{"status":"ok"}` (the database is reachable).

### Port already in use

If port 5432 is taken (for example by a Postgres installed on the machine), set `POSTGRES_PORT=5433`
(or any free port) in the root `.env` and use the same port in `DATABASE_URL` in `apps/api/.env`.

### Moving from MySQL (before ADR 0013)

The project used MySQL until ADR 0013. After pulling that change, update the root `.env` from
`.env.example` (`POSTGRES_*` instead of `MYSQL_*`) and `DATABASE_URL` in `apps/api/.env`, then run
`pnpm db:up`, `pnpm db:deploy` and `pnpm db:seed`. The old `meridian_mysql-data` Docker volume is no
longer used; remove it with `docker volume rm meridian_mysql-data` once you no longer need it.

## Scripts

Run these from the repo root. Turborepo runs each task in every package that defines it.

| Command             | What it does                                   |
| ------------------- | ---------------------------------------------- |
| `pnpm dev:all`      | Start Postgres, then web and API in watch mode |
| `pnpm dev`          | Start web and API in watch mode                |
| `pnpm dev:web`      | Start only the web app                         |
| `pnpm dev:api`      | Start only the API                             |
| `pnpm start`        | Build, then run both apps in production mode   |
| `pnpm db:up`        | Start Postgres and wait until it is healthy    |
| `pnpm db:down`      | Stop Postgres (data is kept)                   |
| `pnpm db:logs`      | Follow Postgres logs                           |
| `pnpm db:migrate`   | Start Postgres, create and apply a migration   |
| `pnpm db:deploy`    | Start Postgres, apply pending migrations       |
| `pnpm db:seed`      | Start Postgres, reset the demo user's data     |
| `pnpm generate`     | Regenerate contract types and Prisma client    |
| `pnpm build`        | Production build of all apps                   |
| `pnpm check`        | Lint, type-check and test everything           |
| `pnpm lint`         | ESLint                                         |
| `pnpm typecheck`    | TypeScript with no emit                        |
| `pnpm test`         | Unit and integration tests (needs Docker)      |
| `pnpm test:e2e`     | Playwright browser tests (needs Postgres)      |
| `pnpm format`       | Format the repo with Prettier                  |
| `pnpm format:check` | Fail if any file is not Prettier-formatted     |

To run a task for a single app: `pnpm --filter @meridian/api test`.

## Repo layout

```text
apps/
  api/        Express API (routes -> controllers -> services -> repositories)
  web/        Next.js App Router web app
  mobile/     Expo app for Android (ADR 0027); talks to the web app's /v1 proxy
packages/
  contract/   openapi.yaml, the single source of truth for the API
  config/     Shared tsconfig, ESLint and Prettier presets
tests/
  e2e/        Playwright browser tests that start both apps
docs/         Build prompt and architecture decision records (docs/adr)
```

## Changing the API or database

1. **API:** edit [packages/contract/openapi.yaml](packages/contract/openapi.yaml), run `pnpm generate`,
   then implement the handler and the web hooks. Generation fails if the contract breaks a lint rule.
2. **Database:** edit [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma), then run
   `pnpm db:migrate` and name the migration. Never edit a migration that has been applied.

Generated code (`packages/contract/generated`, `apps/api/src/generated`) is not committed.

To run only fast tests without Docker: `pnpm --filter @meridian/api exec vitest run --project unit`.

### Where tests live

Tests sit next to the app they test, in a `tests/` folder split by kind. Source folders hold no tests.

| Folder                       | Kind                                        | Runs in         |
| ---------------------------- | ------------------------------------------- | --------------- |
| `apps/api/tests/unit`        | Services and helpers with in-memory fakes   | `pnpm test`     |
| `apps/api/tests/http`        | Express app through Supertest, no database  | `pnpm test`     |
| `apps/api/tests/integration` | Real Postgres in Testcontainers             | `pnpm test`     |
| `apps/web/tests/unit`        | Plain functions (API client, helpers)       | `pnpm test`     |
| `apps/web/tests/component`   | React components with MSW                   | `pnpm test`     |
| `apps/mobile/tests`          | Jest with jest-expo, fake fetch and storage | `pnpm test`     |
| `tests/e2e`                  | Playwright, both apps in a browser          | `pnpm test:e2e` |

Shared helpers live in each `tests/support/` folder.

### End-to-end tests

Playwright starts its own API on port 4100 and a production web build on port 3100, using the
`meridian_e2e` database, so it never touches `pnpm dev` or your demo data.

```bash
pnpm --filter @meridian/e2e exec playwright install chromium   # once
pnpm db:up
pnpm test:e2e
```

The `meridian_e2e` database is created by `docker/postgres/init` when the Postgres volume is first
created.

Service workers are blocked in every spec except `offline.spec.ts`, which tests the installed app's
offline screen (ADR 0025).

## Configuration

The API validates its environment with Zod at startup and exits if anything is missing or invalid.
See [apps/api/.env.example](apps/api/.env.example) for every variable.
Decisions about IDs, money, dates and the contract are in [ADR 0002](docs/adr/0002-contract-first-database-and-ids.md).
Authentication, cookies and the web-to-API proxy are in [ADR 0003](docs/adr/0003-authentication-and-sessions.md).
Email verification and password reset codes are in [ADR 0004](docs/adr/0004-email-verification-and-password-reset.md)
and [ADR 0005](docs/adr/0005-verify-code-before-choosing-a-password.md) (code first, then password).

The demo user is `demo@meridian.local`; the password is `SEED_DEMO_PASSWORD` in `apps/api/.env`.

Defaults: time zone `Asia/Kathmandu`, currency `NPR`.

## Mobile app

What the Android app does:

- **Today:** activities, routines, yesterday's unfinished ones, a weekly review and what needs you
  today across the app.
- **Gym:** workouts with sets, reps, time and a rest timer, records, and body measurements.
- **Money:** transactions, quick add from one typed line, budgets, repeating payments and trends. It can be
  locked with your fingerprint or screen lock.
- **Metrics:** values with goals, streaks and charts.
- **More:** Insights, Plans, Projects, Reminders and Settings (account, currency, categories, and your
  data as CSV files).

The screens open offline with what was last loaded. Changing activities and transactions, finishing a
workout and logging metric values also work offline; they are sent once the phone is back online.

The Android app lives in `apps/mobile` ([ADR 0027](docs/adr/0027-mobile-app-structure.md)). It runs
in Expo Go on a phone or the Android emulator and talks to the web app's `/v1` proxy, so run
`pnpm dev` first.

```bash
cp apps/mobile/.env.example apps/mobile/.env   # once
adb reverse tcp:3000 tcp:3000                  # each time a phone or emulator connects
pnpm --filter @meridian/mobile android         # installs Expo Go and opens the app
```

`adb reverse` lets the app reach the website at `http://localhost:3000`. The emulator's `10.0.2.2`
alias can be blocked by a firewall and then fails silently.

To use Expo Go on a phone on the same Wi-Fi instead, set `EXPO_PUBLIC_WEB_URL` in `apps/mobile/.env`
to `http://<this computer's Wi-Fi address>:3100`, then start everything with one command:

```bash
pnpm dev:mobile   # Postgres, the API, the website on port 3100 for phones, and Expo in LAN mode
```

Scan the QR code with Expo Go. Expo's keys (`r` to reload) work once its task is selected in the
turbo view.

## Production

Meridian runs on Vercel (web), Render (API) and Neon (Postgres), all in Singapore, and deploys from
a manual **Deploy production** button in GitHub Actions. Setup, deploys, rollbacks, backups and
troubleshooting are in the [production runbook](docs/RUNBOOK.md); the reasons are in
[ADR 0012](docs/adr/0012-hosted-deployment.md).

## Future plans

Not built yet; each becomes an ADR when work starts:

- [AI roadmap](docs/AI_ROADMAP.md): quick add from a typed sentence, weekly reviews.
- [Pricing plan](docs/PRICING_PLAN.md): free core tracking, paid AI and insights.
- [Mobile app plan](docs/MOBILE_APP_PLAN.md): the web app installs on phones and works offline on
  Today and Money ([ADR 0025](docs/adr/0025-installable-offline-web-app.md)). The Android app has
  the same screens; it is not in the Play Store yet ([what is left](docs/store/README.md)), and an
  iPhone app comes later.

## Git workflow

- Commits must follow [Conventional Commits](https://www.conventionalcommits.org/), for example
  `feat(money): add transaction list endpoint`. commitlint enforces this.
- The pre-commit hook runs ESLint and Prettier on staged files.
- CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs format check, lint, type-check, tests and build on every push to `main` and every pull request.
