import { ENTRY_WRITE } from "@/features/metrics/entry-writes";
import {
  readPendingEntryWrite,
  withPendingEntryWrites,
} from "@/features/metrics/pending-entry-writes";
import { makeEntry } from "@tests/support/metric-fixtures";

const SUBMITTED_AT = Date.parse("2026-11-28T06:00:00Z");
const waiting = (date: string, value: number | null, metricId = "metric") => ({
  metricId,
  date,
  value,
  submittedAt: SUBMITTED_AT,
});

describe("readPendingEntryWrite", () => {
  const params = { path: { metricId: "metric", date: "2026-11-28" } };

  it("reads a logged and a removed value", () => {
    expect(
      readPendingEntryWrite(ENTRY_WRITE.save, { params, body: { value: 7 } }, SUBMITTED_AT),
    ).toEqual(waiting("2026-11-28", 7));
    expect(readPendingEntryWrite(ENTRY_WRITE.remove, { params }, SUBMITTED_AT)).toEqual(
      waiting("2026-11-28", null),
    );
  });

  it("ignores other saves and unexpected shapes", () => {
    expect(readPendingEntryWrite("createActivity", { params }, SUBMITTED_AT)).toBeUndefined();
    expect(readPendingEntryWrite(ENTRY_WRITE.save, { params }, SUBMITTED_AT)).toBeUndefined();
    expect(readPendingEntryWrite(ENTRY_WRITE.remove, null, SUBMITTED_AT)).toBeUndefined();
  });
});

describe("withPendingEntryWrites", () => {
  const entries = [
    makeEntry({ date: "2026-11-25", value: 1 }),
    makeEntry({ date: "2026-11-27", value: 2 }),
  ];
  const shown = (writes: Parameters<typeof withPendingEntryWrites>[1]) =>
    withPendingEntryWrites(entries, writes, "metric").map(({ date, value }) => [date, value]);

  it("replaces, adds in date order and removes, with the last write winning", () => {
    expect(
      shown([
        waiting("2026-11-27", 8),
        waiting("2026-11-26", 5),
        waiting("2026-11-27", 9),
        waiting("2026-11-25", null),
      ]),
    ).toEqual([
      ["2026-11-26", 5],
      ["2026-11-27", 9],
    ]);
  });

  it("leaves another metric's writes out", () => {
    expect(shown([waiting("2026-11-26", 5, "other")])).toHaveLength(2);
  });
});
