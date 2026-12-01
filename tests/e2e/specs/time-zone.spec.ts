import { expect, test } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";

// A browser somewhere other than the Kathmandu default every other spec pins.
test.use({ timezoneId: "Europe/London" });

test("sign-up stores the browser's time zone, which decides the user's today", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));

  const me = await page.request.get("/v1/me");
  expect(me.ok()).toBe(true);
  expect(await me.json()).toMatchObject({ timeZone: "Europe/London" });
});
