import { expect, type Page } from "@playwright/test";

/**
 * Today in Asia/Kathmandu, shifted by `days`. Test accounts are in that zone because
 * playwright.config.ts pins the browser to it and sign-up takes the browser's zone.
 */
export function kathmanduDay(days = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu" }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * A little of everything through the API, with the page's own session cookies, so screens that
 * are checked or photographed have content in them.
 */
export async function addDemoData(page: Page) {
  const post = async (path: string, data: object, method: "post" | "put" = "post") => {
    const response = await page.request[method](path, { data });
    expect(response.ok(), `${method.toUpperCase()} ${path}`).toBe(true);
    return (await response.json()) as { id: string };
  };
  await post("/v1/activities", { date: kathmanduDay(), title: "Morning run", minutes: 30 });
  await post("/v1/activities", { date: kathmanduDay(), title: "Read", minutes: 20 });
  await post("/v1/transactions", { type: "EXPENSE", amountMinor: 125_000, date: kathmanduDay() });
  await post("/v1/transactions", { type: "INCOME", amountMinor: 900_000, date: kathmanduDay(-2) });
  await post("/v1/plans", {
    title: "Read 4 books",
    startDate: kathmanduDay(-10),
    endDate: kathmanduDay(20),
  });
  await post("/v1/projects", { title: "Write README" });
  await post("/v1/projects", { title: "Ship metrics", status: "DONE" });
  const sleep = await post("/v1/metrics", { name: "Sleep", unit: "hours" });
  for (const [days, value] of [
    [-3, 6.5],
    [-2, 7],
    [-1, 8],
    [0, 7.5],
  ] as const) {
    await post(`/v1/metrics/${sleep.id}/entries/${kathmanduDay(days)}`, { value }, "put");
  }
  await addDemoWorkout(page);
}

/** A push day with a starter exercise every new account has. */
async function addDemoWorkout(page: Page) {
  const response = await page.request.get("/v1/exercises");
  const { items } = (await response.json()) as { items: { id: string; name: string }[] };
  const bench = items.find((exercise) => exercise.name === "Bench press");
  expect(bench, "the Bench press starter exercise").toBeDefined();
  const set = { reps: 8, weightGrams: 60_000, durationSeconds: null, distanceMeters: null };
  const saved = await page.request.post("/v1/workouts", {
    data: {
      date: kathmanduDay(-7),
      name: "Push day",
      minutes: 45,
      notes: null,
      exercises: [{ exerciseId: bench?.id, sets: [set, set, set] }],
    },
  });
  expect(saved.ok(), "POST /v1/workouts").toBe(true);
}
