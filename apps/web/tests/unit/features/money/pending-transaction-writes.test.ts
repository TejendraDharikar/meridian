import { describe, expect, it } from "vitest";
import { TRANSACTION_WRITE } from "@/features/money/api/transaction-writes";
import {
  type PendingTransactionWrite,
  readPendingTransactionWrite,
  waitingTransactionIds,
  withPendingTransactionWrites,
} from "@/features/money/pending-transaction-writes";
import { makeTransaction, TEST_MONTH } from "@tests/support/money-fixtures";

const SUBMITTED_AT = Date.parse("2026-11-20T09:00:00.000Z");
const NEW_ID = "019ac9a0-1c00-7000-8000-000000000002";
const NEW_BODY = {
  id: NEW_ID,
  type: "EXPENSE",
  amountMinor: 45_000,
  currency: "NPR",
  date: "2026-11-20",
} as const;

function create(overrides: Partial<{ date: string; note: string }> = {}) {
  return {
    kind: "create",
    transaction: { ...NEW_BODY, ...overrides },
    submittedAt: SUBMITTED_AT,
  } satisfies PendingTransactionWrite;
}

function update(transactionId: string, changes: Record<string, unknown>) {
  return {
    kind: "update",
    transactionId,
    changes,
    submittedAt: SUBMITTED_AT,
  } satisfies PendingTransactionWrite;
}

describe("readPendingTransactionWrite", () => {
  it("reads each kind of save from its variables", () => {
    expect(
      readPendingTransactionWrite(TRANSACTION_WRITE.create, { body: NEW_BODY }, SUBMITTED_AT),
    ).toEqual(create());
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.update,
        { params: { path: { transactionId: "t1" } }, body: { note: null } },
        SUBMITTED_AT,
      ),
    ).toEqual(update("t1", { note: null }));
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.delete,
        { params: { path: { transactionId: "t1" } } },
        0,
      ),
    ).toEqual({ kind: "delete", transactionId: "t1" });
  });

  it("ignores other saves and variables in an unexpected shape", () => {
    expect(readPendingTransactionWrite("createActivity", { body: NEW_BODY }, 0)).toBeUndefined();
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.create,
        { body: { ...NEW_BODY, type: "GIFT" } },
        0,
      ),
    ).toBeUndefined();
  });
});

describe("withPendingTransactionWrites", () => {
  it("adds a new transaction in the server's order: newest day first", () => {
    const older = makeTransaction({ date: "2026-11-15" });
    const newer = makeTransaction({ date: "2026-11-25" });

    const items = withPendingTransactionWrites([newer, older], [create()], TEST_MONTH);

    expect(items.map((transaction) => transaction.id)).toEqual([newer.id, NEW_ID, older.id]);
    expect(items[1]).toMatchObject({
      categoryId: null,
      note: null,
      recurringTransactionId: null,
      createdAt: "2026-11-20T09:00:00.000Z",
    });
  });

  it("puts the newest addition first on the same day", () => {
    const earlier = makeTransaction({ date: "2026-11-20", createdAt: "2026-11-20T01:00:00.000Z" });

    const items = withPendingTransactionWrites([earlier], [create()], TEST_MONTH);

    expect(items.map((transaction) => transaction.id)).toEqual([NEW_ID, earlier.id]);
  });

  it("leaves out a transaction for another month, and stores a blank note as none", () => {
    expect(withPendingTransactionWrites([], [create({ date: "2026-12-01" })], TEST_MONTH)).toEqual(
      [],
    );
    expect(
      withPendingTransactionWrites([], [create({ note: "  " })], TEST_MONTH)[0]?.note,
    ).toBeNull();
  });

  it("applies an edit, moving the transaction out of or into the month", () => {
    const lunch = makeTransaction({ note: "Lunch", categoryId: "c1" });

    expect(
      withPendingTransactionWrites([lunch], [update(lunch.id, { amountMinor: 1 })], TEST_MONTH)[0],
    ).toMatchObject({ amountMinor: 1, note: "Lunch", categoryId: "c1" });

    const moveOut = [update(lunch.id, { date: "2026-12-02" })];
    expect(withPendingTransactionWrites([lunch], moveOut, TEST_MONTH)).toEqual([]);
    expect(
      withPendingTransactionWrites([], moveOut, "2026-12", new Map([[lunch.id, lunch]])),
    ).toEqual([expect.objectContaining({ id: lunch.id, date: "2026-12-02" })]);
  });

  it("removes a deleted transaction, including one added while offline", () => {
    const lunch = makeTransaction();
    const writes: PendingTransactionWrite[] = [
      create(),
      { kind: "delete", transactionId: lunch.id },
      { kind: "delete", transactionId: NEW_ID },
    ];

    expect(withPendingTransactionWrites([lunch], writes, TEST_MONTH)).toEqual([]);
  });
});

describe("waitingTransactionIds", () => {
  it("lists every transaction a waiting save touches", () => {
    expect(waitingTransactionIds([create(), { kind: "delete", transactionId: "t1" }])).toEqual(
      new Set([NEW_ID, "t1"]),
    );
  });
});
