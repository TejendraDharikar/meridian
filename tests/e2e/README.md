# @meridian/e2e

Playwright browser tests for the whole app. They start their own API (port 4100) and a production
build of the web app (port 3100) against the `meridian_e2e` database, so `pnpm dev` and the demo data
are never touched. Tests run on a desktop and a phone viewport.

```bash
pnpm --filter @meridian/e2e exec playwright install chromium   # once per machine
pnpm db:up
pnpm test:e2e
```

Set `E2E_DATABASE_URL` to use a different database (CI does). Otherwise the database URL is read from
`apps/api/.env` with the database name swapped for `meridian_e2e`.

## Accessibility scans

`specs/accessibility.spec.ts` and `specs/errors.spec.ts` run axe (`@axe-core/playwright`) against
WCAG 2.2 A/AA on every screen, in light and dark, under reduced motion. A failure lists each rule,
element and fix. Use `expectNoAccessibilityViolations(page, label)` from `support/accessibility.ts`
to scan any new screen.
