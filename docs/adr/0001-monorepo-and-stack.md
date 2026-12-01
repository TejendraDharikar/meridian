# ADR 0001: Monorepo layout and tool versions

- Status: Accepted
- Date: 2026-11-28

## Context

Meridian has a web app and an API that share an OpenAPI contract and tooling config.
The stack is fixed by [BUILD_PROMPT.md](../BUILD_PROMPT.md). This ADR records how it was set up
and where we deliberately did not take the newest release.

## Decision

- **pnpm workspaces + Turborepo.** `apps/web`, `apps/api`, `packages/contract`, `packages/config`.
  Shared tsconfig, ESLint and Prettier presets live in `@meridian/config` so each app's config is a
  one-line import.
- **Exact versions** are pinned in every `package.json`, so installs are reproducible and upgrades are
  explicit commits.
- **TypeScript 6.0, not 7.0.** typescript-eslint 8.x supports only TypeScript below 6.1, and we rely on its
  type-aware strict rules. Revisit when typescript-eslint supports TypeScript 7.
- **ESLint 9, not 10.** `eslint-config-next` depends on `eslint-plugin-react`, `eslint-plugin-import`
  and `eslint-plugin-jsx-a11y`, which do not yet support ESLint 10. ESLint 9 is past upstream support,
  but it only runs at dev time, so the risk is low. Upgrade once those plugins support ESLint 10.
- **MySQL 8.4 (LTS)** in Docker Compose, with the server time zone set to UTC and `utf8mb4`.
- **Testing Library + jsdom** were added for web component tests (approved addition to the stack list).
- **Supply-chain settings.** pnpm blocks install scripts by default. Only `esbuild` is allowed
  (`allowBuilds` in `pnpm-workspace.yaml`), because it downloads its native binary on install.
  We keep pnpm's minimum release age check and pick an older version rather than add exclusions.
- **Product defaults:** time zone `Asia/Kathmandu`, currency `NPR`.

## Consequences

- Upgrading TypeScript or ESLint is a tracked task, not a routine bump.
- A new package that needs an install script must be added to `allowBuilds` on purpose.
