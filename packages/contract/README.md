# @meridian/contract

`openapi.yaml` is the single source of truth for the Meridian API.

1. Edit `openapi.yaml`.
2. Run `pnpm generate` (Turborepo also runs it before build, lint, typecheck and test).
3. Implement the API handler, then the web hooks.

`generated/` is created by the generator and is not committed. Never edit it by hand.
Lint rules live in `redocly.yaml`; generation fails if the contract breaks one.
