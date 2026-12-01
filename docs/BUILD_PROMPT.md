# Meridian: build prompt for Claude Code

## How to use this file
1. Create an empty folder `meridian`, open it in VS Code, and save this file as `docs/BUILD_PROMPT.md`.
2. Open Claude Code in that folder and send this message:
   > Read docs/BUILD_PROMPT.md fully. Do not write code yet. First reply with a short plan for Phase 0 and any questions. After I approve, build one phase at a time and stop at each checkpoint.
3. Copy the "Rules for every change" section into a `CLAUDE.md` file at the repo root so every future session follows it.

---

## 1. Product

Meridian is a personal life tracker. One user logs in and tracks:
- **Activities**: what they did each day, with category and minutes, and a done/not done tick.
- **Money**: expenses and income with categories, plus a monthly summary and spending by category.
- **Plans**: goals with a start and end date shown on a timeline (upcoming, in progress, overdue, done).
- **Projects**: a board with Pending, Ongoing and Done columns.
- **Metrics**: user-defined numbers (sleep, weight, water, mood) with one entry per day and a trend line.

It starts as a single-user tool, but must be built so it can become a multi-user product without a rewrite.

## 2. Stack (use current stable versions; read the official docs before using any API)

| Area | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Web | Next.js (App Router), TypeScript strict, Tailwind CSS |
| Server state | TanStack Query |
| Forms | React Hook Form + Zod |
| API | Express.js, TypeScript strict |
| Contract | OpenAPI 3.1 file is the single source of truth |
| Contract tooling | `openapi-typescript` (types), `openapi-fetch` + `openapi-react-query` (typed client), `express-openapi-validator` (request validation) |
| Database | MySQL 8 with Prisma ORM and Prisma Migrate |
| Auth | Email + password, argon2 hashing, short-lived access token and rotating refresh token in httpOnly cookies |
| Logging | pino |
| Tests | Vitest, Supertest, Testcontainers (MySQL), Playwright, MSW |
| Quality | ESLint, Prettier, Husky + lint-staged, commitlint (conventional commits) |
| Local infra | Docker Compose |
| CI | GitHub Actions |

Do not add libraries outside this list without asking me first and explaining why.

## 3. Repo layout

```
meridian/
  apps/
    web/                 # Next.js app
    api/                 # Express app + Prisma
  packages/
    contract/            # openapi.yaml + generated types (never edit generated files)
    config/              # shared tsconfig, eslint, prettier
  docs/                  # BUILD_PROMPT.md, ARCHITECTURE.md, ADRs
  docker-compose.yml
  CLAUDE.md
```

## 4. Architecture rules

**Contract first.** For every feature, edit `packages/contract/openapi.yaml` first, run the generator, then implement the API handler, then the web hooks. The API rejects any request that does not match the contract. The web app never uses hand-written request types.

**API layers (each file has one job):**
`routes` (wiring only) -> `controllers` (HTTP in/out, no logic) -> `services` (business rules, no Prisma imports) -> `repositories` (all Prisma queries live here). Services receive repositories through constructor injection so they can be tested with fakes.

**Web structure:** feature folders (`features/money`, `features/plans`, and so on). Each has `api/` (query and mutation hooks), `components/`, and `types.ts` if needed. Shared UI lives in `components/ui`. Use a query-key factory per feature. Use optimistic updates for quick toggles such as ticking an activity. Show loading, empty and error states on every list.

**Multi-user from day one:** every table except `User` has a `userId` column. Every repository method takes `userId` and filters by it. There must be no query anywhere that reads another user's rows.

**Data rules:**
- Money is stored as integer minor units (for example cents) plus a currency code. Never use floats for money.
- Store timestamps in UTC. Store calendar days as `DATE`. Store the user's time zone on the `User` row and use it to decide what "today" means.
- Every table has `createdAt` and `updatedAt`. Transactions use soft delete (`deletedAt`).
- Add indexes on `(userId, date)` style columns used by list queries.
- List endpoints use cursor pagination and return a stable sort order.

**Initial models:** `User`, `Category` (kind: ACTIVITY or EXPENSE or INCOME), `Activity`, `Transaction`, `Plan`, `Project` (status enum PENDING, ONGOING, DONE, with `position`), `Metric`, `MetricEntry` (unique on metricId + date), `RefreshToken`.

**Errors:** one error middleware returns RFC 7807 problem-details JSON. Services throw typed errors (`NotFoundError`, `ValidationError`, `ConflictError`). Controllers never catch and format errors by hand.

**Security baseline:** helmet, strict CORS from an env allow-list, rate limiting on auth routes, password rules, cookie flags (`httpOnly`, `secure` in production, `sameSite`), no secrets in the repo, env variables validated with Zod at startup (the app refuses to start if one is missing).

**Operations baseline:** `GET /healthz` (process is up) and `GET /readyz` (database reachable), a request ID on every log line, graceful shutdown, structured JSON logs.

## 5. Visual design (match the existing Meridian prototype)

- Palette as design tokens in Tailwind theme: ink `#0D1B2A`, background `#EDF1F4`, surface `#FFFFFF`, teal accent `#0E7C86`, amber highlight `#FFB627`; dark mode with background `#091017`, surface `#111B25`, accent `#3DD6C6`.
- Fonts: Bricolage Grotesque for headings and numbers, Instrument Sans for body (use `next/font`).
- The Today screen opens with a dark hero card holding a progress ring (done / total) and time logged.
- Pill-style tab navigation. Soft rounded surfaces with light shadows.
- Motion: one staggered entrance when switching tabs; bars and the ring draw in; money totals count up. Respect `prefers-reduced-motion`.
- Accessibility: visible focus rings, labels on every input, 4.5:1 text contrast, full keyboard use, 44px touch targets on mobile.

## 6. Rules for every change (copy this section into CLAUDE.md)

1. **Plan before coding.** For any task bigger than a small fix, state the plan in a few lines and wait for approval.
2. **Small, readable code.** Functions do one thing and are short. Names say what things are (`getMonthlySpendByCategory`, not `getData`). No clever tricks. Prefer boring and obvious.
3. **KISS, DRY, YAGNI.** Do not build features or abstractions that are not needed now. Remove duplication only once it appears a third time.
4. **SOLID where it helps:** single responsibility per file, dependencies injected, depend on interfaces at the service boundary.
5. **No magic values.** Constants and enums have names. Config comes from validated env variables.
6. **TypeScript strict.** No `any`. No unchecked casts. Narrow types instead.
7. **Comments explain why, not what.** Write a short doc comment on every exported function that is not obvious.
8. **Tests with every feature.** Services get unit tests. Every endpoint gets an integration test against a real MySQL test container. Each main screen gets one Playwright flow. Test the failure paths, not only the happy path.
9. **Never edit generated files.** Change the contract and regenerate.
10. **Commit per logical step** using conventional commits (`feat(money): add transaction list endpoint`). Keep each commit buildable and passing tests.
11. **Migrations are append-only.** Never edit a migration that has been applied. Create a new one.
12. **Ask when unclear.** If a requirement is ambiguous, ask one concrete question instead of guessing.
13. **Update docs.** When a decision changes the architecture, add a short ADR in `docs/adr/`.

## 7. Phases (stop and report at the end of each)

- **Phase 0: Scaffold.** Monorepo, shared config, lint/format/hooks, Docker Compose with MySQL, empty Next.js and Express apps that start, `/healthz`, CI that runs lint, type-check and tests.
- **Phase 1: Contract and database.** Full `openapi.yaml` for all features, Prisma schema, first migration, seed script with demo data, type generation wired into the build.
- **Phase 2: Auth.** Register, login, logout, refresh, `/me`. Protected-route middleware on the API and a protected layout on the web.
- **Phase 3: Today (activities).** CRUD, day navigation, progress ring hero, optimistic tick.
- **Phase 4: Money.** Transactions CRUD, monthly summary, spend by category, currency setting.
- **Phase 5: Plans.** CRUD and the timeline view with the today marker.
- **Phase 6: Projects.** Board with move between columns and ordering.
- **Phase 7: Metrics.** Definitions, daily entries, trend chart.
- **Phase 8: Polish.** Animations, dark mode, accessibility pass, empty and error states, CSV export of all data.
- **Phase 9: Deployment.** Production Dockerfiles, production Compose file, CI/CD pipeline, backup script, README runbook.

## 8. Definition of done for each phase
- Lint, type-check and all tests pass in CI.
- New endpoints are in the contract and covered by integration tests.
- The feature works in the browser on desktop and phone width.
- README or ADR updated if setup or decisions changed.
- A short summary of what changed and what to check manually.

Start now: reply with the Phase 0 plan and any questions. Do not write code yet.
