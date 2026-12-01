import { expect, test } from "@playwright/test";

// The e2e API listens here directly (playwright.config.ts); the web app proxies to it.
const API_ORIGIN = "http://localhost:4100";

test("origin guard: the API refuses direct calls but serves the web app", async ({ request }) => {
  const direct = await request.get(`${API_ORIGIN}/v1/me`);
  expect(direct.status()).toBe(403);
  await expect(await request.get(`${API_ORIGIN}/healthz`)).toBeOK();

  // Through the web app's proxy the secret is added, so the API's own login check answers.
  const proxied = await request.get("/v1/me");
  expect(proxied.status()).toBe(401);
});
