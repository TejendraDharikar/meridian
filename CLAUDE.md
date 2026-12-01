# CLAUDE.md

Meridian is a personal life tracker (activities, money, plans, projects, metrics).
The full spec, stack and phase plan live in [docs/BUILD_PROMPT.md](docs/BUILD_PROMPT.md). Read it before starting work.

## Project defaults

- Default time zone: `Asia/Kathmandu`. Default currency: `NPR` (minor unit: paisa).
- Ports: web 3000, API 4000, Postgres 5432. Database: PostgreSQL 17 (ADR 0013).
- Commit locally on `main`; the owner pushes to GitHub over HTTPS with their own token.
- Contract first: edit `packages/contract/openapi.yaml`, run `pnpm generate`, then API, then web.
- Generated code is not committed (`packages/contract/generated`, `apps/api/src/generated`).
- Every new pnpm install script must be listed in `pnpm-workspace.yaml` `allowBuilds` with a reason.
- Tests never live in `src/`. API: `apps/api/tests/{unit,http,integration,support}`. Web:
  `apps/web/tests/{unit,component,support}`. Browser tests: the `tests/e2e` package.

## Rules for every change

1. **Plan before coding.** For any task bigger than a small fix, state the plan in a few lines and wait for approval.
2. **Small, readable code.** Functions do one thing and are short. Names say what things are (`getMonthlySpendByCategory`, not `getData`). No clever tricks. Prefer boring and obvious.
3. **KISS, DRY, YAGNI.** Do not build features or abstractions that are not needed now. Remove duplication only once it appears a third time.
4. **SOLID where it helps:** single responsibility per file, dependencies injected, depend on interfaces at the service boundary.
5. **No magic values.** Constants and enums have names. Config comes from validated env variables.
6. **TypeScript strict.** No `any`. No unchecked casts. Narrow types instead.
7. **Comments explain why, not what.** Write a short doc comment on every exported function that is not obvious.
8. **Tests with every feature.** Services get unit tests. Every endpoint gets an integration test against a real Postgres test container. Each main screen gets one Playwright flow. Test the failure paths, not only the happy path.
9. **Never edit generated files.** Change the contract and regenerate.
10. **Commit per logical step** using conventional commits (`feat(money): add transaction list endpoint`). Keep each commit buildable and passing tests.
11. **Migrations are append-only.** Never edit a migration that has been applied. Create a new one.
12. **Ask when unclear.** If a requirement is ambiguous, ask one concrete question instead of guessing.
13. **Update docs.** When a decision changes the architecture, add a short ADR in `docs/adr/`.
