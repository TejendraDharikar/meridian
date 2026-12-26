import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { signUp, uniqueEmail } from "../support/accounts.js";
import { addDemoData, kathmanduDay } from "../support/demo-data.js";

const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

/** Clicks a download button and returns the saved file's name and lines. */
async function downloadCsv(page: Page, label: string) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: `Download ${label} as CSV` }).click(),
  ]);
  const text = await readFile(await download.path(), "utf8");
  expect(text.startsWith(BYTE_ORDER_MARK)).toBe(true);
  return {
    fileName: download.suggestedFilename(),
    lines: text.slice(BYTE_ORDER_MARK.length).split("\r\n").filter(Boolean),
  };
}

test("export: download each kind of data as CSV from Settings", async ({
  page,
  request,
}, testInfo) => {
  await signUp(page, request, uniqueEmail(testInfo));
  await addDemoData(page);
  await page.getByRole("link", { name: "Settings" }).click();

  const transactions = await downloadCsv(page, "Transactions");
  expect(transactions.fileName).toBe(`meridian-transactions-${kathmanduDay()}.csv`);
  expect(transactions.lines).toEqual([
    "date,type,amount,currency,category,note",
    `${kathmanduDay(-2)},income,9000.00,NPR,,`,
    `${kathmanduDay()},expense,1250.00,NPR,,`,
  ]);

  const metrics = await downloadCsv(page, "Metric values");
  expect(metrics.lines[0]).toBe("metric,unit,date,value");
  expect(metrics.lines.at(-1)).toBe(`Sleep,hours,${kathmanduDay()},7.5`);

  for (const label of ["Activities", "Plans", "Projects", "Workouts"]) {
    const file = await downloadCsv(page, label);
    // A header plus the demo rows.
    expect(file.lines.length, label).toBeGreaterThan(1);
  }
});
