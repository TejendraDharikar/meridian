import {
  readPendingTransactionWrite,
  withPendingTransactionWrites,
  type PendingTransactionWrite,
} from "@/features/money/pending-transaction-writes";
import { TRANSACTION_WRITE } from "@/features/money/transaction-writes";
import { makeTransaction } from "@tests/support/api-data";

const MONTH = "2026-12";
const SUBMITTED_AT = Date.parse("2026-12-12T09:00:00.000Z");
const NEW_ID = "019ac9a0-1c00-7000-8000-000000000001";

function newBody(date = "2026-12-12") {
  return { id: NEW_ID, type: "EXPENSE", amountMinor: 30_000, currency: "NPR", date } as const;
}

function create(date?: string): PendingTransactionWrite {
  return { kind: "create", transaction: newBody(date), submittedAt: SUBMITTED_AT };
}

describe("readPendingTransactionWrite", () => {
  it("reads an add, an edit and a delete from their variables", () => {
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.update,
        { params: { path: { transactionId: "t1" } }, body: { amountMinor: 50_000, note: null } },
        SUBMITTED_AT,
      ),
    ).toEqual({
      kind: "update",
      transactionId: "t1",
      changes: { amountMinor: 50_000, note: null },
      submittedAt: SUBMITTED_AT,
    });
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.create,
        { body: newBody(), queuedWhileOffline: true },
        SUBMITTED_AT,
      ),
    ).toEqual(create());
    expect(
      readPendingTransactionWrite(
        TRANSACTION_WRITE.delete,
        { params: { path: { transactionId: "t1" } } },
        0,
      ),
    ).toEqual({ kind: "delete", transactionId: "t1" });
  });

  it("ignores other saves and variables in an unexpected shape", () => {
    expect(readPendingTransactionWrite("createActivity", { body: {} }, 0)).toBeUndefined();
    expect(
      readPendingTransactionWrite(TRANSACTION_WRITE.create, { body: { type: "GIFT" } }, 0),
    ).toBeUndefined();
    expect(readPendingTransactionWrite(TRANSACTION_WRITE.delete, { params: {} }, 0)).toBe(
      undefined,
    );
  });
});

describe("withPendingTransactionWrites", () => {
  it("puts a new transaction in the server's order: newest day first", () => {
    const older = makeTransaction({ date: "2026-12-10" });
    const newer = makeTransaction({ date: "2026-12-14" });

    const ids = withPendingTransactionWrites([newer, older], [create()], MONTH).map(
      (transaction) => transaction.id,
    );

    expect(ids).toEqual([newer.id, NEW_ID, older.id]);
  });

  it("leaves out a new transaction dated in another month", () => {
    expect(withPendingTransactionWrites([], [create("2026-11-30")], MONTH)).toEqual([]);
  });

  it("shows an add once when the server already holds it", () => {
    const saved = makeTransaction({ id: NEW_ID, date: "2026-12-12" });

    expect(withPendingTransactionWrites([saved], [create()], MONTH)).toHaveLength(1);
  });

  it("applies an edit, where null removes the category or note", () => {
    const momo = makeTransaction({ date: "2026-12-12", categoryId: "c1", note: "momo" });

    const [edited] = withPendingTransactionWrites(
      [momo],
      [
        {
          kind: "update",
          transactionId: momo.id,
          changes: { amountMinor: 50_000, categoryId: null, note: null },
          submittedAt: SUBMITTED_AT,
        },
      ],
      MONTH,
    );

    expect(edited).toMatchObject({ amountMinor: 50_000, categoryId: null, note: null });
  });

  it("keeps what an edit leaves out", () => {
    const momo = makeTransaction({ date: "2026-12-12", categoryId: "c1", note: "momo" });

    const [edited] = withPendingTransactionWrites(
      [momo],
      [{ kind: "update", transactionId: momo.id, changes: { amountMinor: 1 }, submittedAt: 0 }],
      MONTH,
    );

    expect(edited).toMatchObject({ categoryId: "c1", note: "momo" });
  });

  it("moves a transaction out of the month, and into it from another month on the phone", () => {
    const momo = makeTransaction({ date: "2026-12-12", note: "momo" });
    const move: PendingTransactionWrite[] = [
      {
        kind: "update",
        transactionId: momo.id,
        changes: { date: "2026-11-30" },
        submittedAt: SUBMITTED_AT,
      },
    ];

    expect(withPendingTransactionWrites([momo], move, MONTH)).toEqual([]);
    expect(withPendingTransactionWrites([], move, "2026-11", new Map([[momo.id, momo]]))).toEqual([
      expect.objectContaining({ id: momo.id, date: "2026-11-30" }),
    ]);
  });

  it("removes a deleted transaction, including one added offline", () => {
    const momo = makeTransaction({ date: "2026-12-12" });
    const writes: PendingTransactionWrite[] = [
      create(),
      { kind: "delete", transactionId: momo.id },
      { kind: "delete", transactionId: NEW_ID },
    ];

    expect(withPendingTransactionWrites([momo], writes, MONTH)).toEqual([]);
  });
});
