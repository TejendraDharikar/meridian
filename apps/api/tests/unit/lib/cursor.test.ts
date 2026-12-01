import { describe, expect, it } from "vitest";
import { ValidationError } from "../../../src/errors/app-errors.js";
import { decodeCursor, encodeCursor, toPage } from "../../../src/lib/cursor.js";

describe("encodeCursor / decodeCursor", () => {
  it("round-trips the sort keys", () => {
    const cursor = encodeCursor(["2026-11-28T10:00:00.000Z", "abc"]);

    expect(decodeCursor(cursor, 2)).toEqual(["2026-11-28T10:00:00.000Z", "abc"]);
  });

  it.each([
    ["not base64 json", "%%%"],
    ["wrong length", encodeCursor(["only-one"])],
    ["not an array", Buffer.from('{"a":1}').toString("base64url")],
    ["non-string values", Buffer.from("[1,2]").toString("base64url")],
  ])("rejects a cursor that is %s", (_reason, cursor) => {
    expect(() => decodeCursor(cursor, 2)).toThrow(ValidationError);
  });
});

describe("toPage", () => {
  const keyOf = (item: number) => [String(item)];

  it("returns a cursor from the last item when an extra row exists", () => {
    const page = toPage([1, 2, 3], 2, keyOf);

    expect(page.items).toEqual([1, 2]);
    expect(page.nextCursor).not.toBeNull();
    expect(decodeCursor(page.nextCursor ?? "", 1)).toEqual(["2"]);
  });

  it("returns a null cursor on the last page", () => {
    expect(toPage([1, 2], 2, keyOf)).toEqual({ items: [1, 2], nextCursor: null });
    expect(toPage([], 2, keyOf)).toEqual({ items: [], nextCursor: null });
  });
});
