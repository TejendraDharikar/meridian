import { beforeEach, describe, expect, it } from "vitest";
import { UnauthorizedError } from "../../../src/errors/app-errors.js";
import { ExportService } from "../../../src/services/export.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryBodyProfileRepository } from "../../support/fakes/in-memory-body-profile.repository.js";
import { InMemoryExportRepository } from "../../support/fakes/in-memory-export.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

// 20:00 UTC is already 29 November in Kathmandu (UTC+05:45).
const NOW = new Date("2026-11-28T20:00:00Z");
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);
const DONE_AT = new Date("2026-11-28T03:15:00.000Z");

let exports: InMemoryExportRepository;
let service: ExportService;
let userId: string;

beforeEach(async () => {
  const users = new InMemoryUserRepository();
  exports = new InMemoryExportRepository();
  service = new ExportService({
    exports,
    bodyProfiles: new InMemoryBodyProfileRepository(),
    users,
    clock: new FakeClock(NOW),
  });
  userId = (await users.create({ email: "a@b.test", displayName: "A", timeZone: "Asia/Kathmandu" }))
    .id;
});

/** The CSV's lines without the byte order mark and the final empty line. */
function linesOf(csv: string): string[] {
  expect(csv.startsWith(BYTE_ORDER_MARK)).toBe(true);
  return csv.slice(BYTE_ORDER_MARK.length).split("\r\n").slice(0, -1);
}

describe("export", () => {
  it("names the file with the dataset and the user's today", async () => {
    const file = await service.export(userId, "activities");

    expect(file.fileName).toBe("meridian-activities-2026-11-29.csv");
    expect(linesOf(file.csv)).toEqual(["date,title,category,minutes,done,done_at"]);
  });

  it("writes activities with category names and done as yes or no", async () => {
    exports.set(userId, {
      activities: [
        {
          date: "2026-11-28",
          title: "Run",
          category: "Exercise",
          minutes: 30,
          isDone: true,
          doneAt: DONE_AT,
        },
        {
          date: "2026-11-29",
          title: "Read",
          category: null,
          minutes: 0,
          isDone: false,
          doneAt: null,
        },
      ],
    });

    const { csv } = await service.export(userId, "activities");

    expect(linesOf(csv).slice(1)).toEqual([
      "2026-11-28,Run,Exercise,30,yes,2026-11-28T03:15:00.000Z",
      "2026-11-29,Read,,0,no,",
    ]);
  });

  it("writes money in normal units next to its currency, and guards formula-like notes", async () => {
    exports.set(userId, {
      transactions: [
        {
          date: "2026-11-28",
          type: "EXPENSE",
          amountMinor: 125_050n,
          currency: "NPR",
          category: "Food",
          note: "=cmd()",
        },
        {
          date: "2026-11-28",
          type: "INCOME",
          amountMinor: 900n,
          currency: "JPY",
          category: null,
          note: null,
        },
      ],
    });

    const { csv } = await service.export(userId, "transactions");

    expect(linesOf(csv)).toEqual([
      "date,type,amount,currency,category,note",
      "2026-11-28,expense,1250.50,NPR,Food,'=cmd()",
      "2026-11-28,income,900,JPY,,",
    ]);
  });

  it("writes plan status as of the user's today", async () => {
    exports.set(userId, {
      plans: [
        {
          title: "Trek",
          description: "Base camp, then back",
          startDate: "2026-11-01",
          endDate: "2026-11-28",
          completedAt: null,
        },
        {
          title: "Book",
          description: null,
          startDate: "2026-11-01",
          endDate: "2026-11-29",
          completedAt: null,
        },
      ],
    });

    const { csv } = await service.export(userId, "plans");

    // 28 November has already ended in Kathmandu, so the first plan is overdue.
    expect(linesOf(csv).slice(1)).toEqual([
      'Trek,2026-11-01,2026-11-28,overdue,,"Base camp, then back"',
      "Book,2026-11-01,2026-11-29,in_progress,,",
    ]);
  });

  it("writes projects and metric entries, keeping negative values as numbers", async () => {
    exports.set(userId, {
      projects: [{ status: "ONGOING", position: 0, title: "Site", description: null }],
      metricEntries: [{ metric: "Balance", unit: null, date: "2026-11-28", value: -2.5 }],
    });

    expect(linesOf((await service.export(userId, "projects")).csv)).toEqual([
      "status,position,title,description",
      "ongoing,0,Site,",
    ]);
    expect(linesOf((await service.export(userId, "metric-entries")).csv)).toEqual([
      "metric,unit,date,value",
      "Balance,,2026-11-28,-2.5",
    ]);
  });

  it("refuses a session whose user no longer exists", async () => {
    await expect(service.export("missing-user", "plans")).rejects.toBeInstanceOf(UnauthorizedError);
  });
});
