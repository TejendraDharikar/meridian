# ADR 0002: Contract-first codegen, database conventions and IDs

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 1 adds the full API contract and the database. The decisions below are hard to change later,
because they shape every endpoint, table and migration.

## Decision

### Contract and code generation

- `packages/contract/openapi.yaml` is the single source of truth. `pnpm generate` runs
  `openapi-typescript`, and Turborepo runs it before every build, lint, type-check and test.
- Contract lint uses Redocly's `recommended-strict` rules through the copy of `@redocly/openapi-core`
  that `openapi-typescript` already ships, configured in `packages/contract/redocly.yaml`.
  We did not add `@redocly/cli`, Spectral or vacuum: they would duplicate this with a larger footprint.
- Generated code (contract types and the Prisma client) is **not committed**. It is rebuilt on
  `pnpm install` and before every task, so it cannot drift from its source.
- The API validates every request against the contract with `express-openapi-validator`
  (unknown paths, methods and query parameters are rejected; all field errors are returned at once).
  Responses are validated too, except in production.
- Every operation has a `default` problem-details response, so 500s and not-yet-implemented
  routes still match the contract.
- Resource routes live under `/v1`. Probes (`/healthz`, `/readyz`) stay at the root.

### Database

- **Prisma 7.10** (the latest stable; npm's `latest` tag points at an 8.0 release candidate).
  Prisma 7 needs a driver adapter; we use the official `@prisma/adapter-mariadb`, which supports MySQL.
- **IDs are UUID v7** stored as `CHAR(36)`. They are not guessable by counting, are safe to expose in
  URLs for a multi-user product, and sort by creation time, which keeps cursor pagination simple.
- **Money** is `BIGINT UNSIGNED` minor units plus a `CHAR(3)` currency. A 32-bit integer would cap a
  single transaction at about 21 million NPR. The API exposes it as a JSON integer (safe up to 2^53).
- **Calendar days** are `DATE`, timestamps are `DATETIME(3)` in UTC (MySQL runs with `+00:00`).
  "Today" is computed from the user's `timeZone` (default `Asia/Kathmandu`).
- **Metric values** are `DOUBLE`: they are measurements, not money.
- Every table has `userId` (except `User`), `createdAt` and `updatedAt`; deleting a user cascades.
  Only transactions are soft-deleted (`deletedAt`), as the spec requires.
- Refresh tokens are stored as SHA-256 hashes with a `familyId`, so reuse of a rotated token can
  revoke the whole family (implemented in Phase 2).

### Connections

- The pool uses explicit 3-second connect and acquire timeouts so `/readyz` fails fast instead of
  hanging for the driver's 20-second default.
- MySQL 8.4's default authentication needs TLS or `allowPublicKeyRetrieval` after a server restart.
  Local Docker uses `?allowPublicKeyRetrieval=true` in `DATABASE_URL`; production must use TLS
  instead (Phase 9), because key retrieval over an untrusted network allows a man-in-the-middle.
- `prisma migrate dev` needs a temporary shadow database. The local MySQL user is granted rights on
  `prisma_migrate_shadow_db_%` databases only (`docker/mysql/init`), not global `CREATE`.

### Install scripts

pnpm blocks dependency install scripts. Each one is listed in `pnpm-workspace.yaml` with a reason:
only `esbuild` runs. `argon2` loads its bundled prebuilt binary, and Prisma's CLI works without its
install script.

## Consequences

- Adding an endpoint always starts with the contract; the API and web cannot compile against an
  operation that does not exist.
- Integration tests need Docker (Testcontainers starts MySQL 8.4 and runs the real migrations).
- Changing the ID or money representation later would mean rewriting every table, so we treat these
  as fixed.
