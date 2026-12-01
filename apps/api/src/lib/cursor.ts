import { ValidationError } from "../errors/app-errors.js";

/**
 * Opaque page cursors. A cursor holds the sort-key values of the last item on a page, so the next
 * page starts strictly after it. Clients must treat it as an opaque string.
 */
export type CursorValues = readonly string[];

const CURSOR_ENCODING = "base64url";
const CURSOR_PATH = "/query/cursor";

/** Turns the sort keys of a page's last item into a cursor string. */
export function encodeCursor(values: CursorValues): string {
  return Buffer.from(JSON.stringify(values), "utf8").toString(CURSOR_ENCODING);
}

/** For cursors that decode but hold a value the caller cannot use, such as a bad timestamp. */
export function invalidCursorError(): ValidationError {
  return new ValidationError("The page cursor is not valid", [
    { path: CURSOR_PATH, message: "Use the nextCursor value from a previous page" },
  ]);
}

function parseCursorJson(cursor: string): unknown {
  try {
    return JSON.parse(Buffer.from(cursor, CURSOR_ENCODING).toString("utf8"));
  } catch {
    throw invalidCursorError();
  }
}

/** Reads a cursor back into its sort keys. Throws ValidationError for anything we did not issue. */
export function decodeCursor(cursor: string, expectedLength: number): CursorValues {
  const parsed = parseCursorJson(cursor);
  if (
    !Array.isArray(parsed) ||
    parsed.length !== expectedLength ||
    !parsed.every((value): value is string => typeof value === "string")
  ) {
    throw invalidCursorError();
  }
  return parsed;
}

export interface Page<Item> {
  items: Item[];
  nextCursor: string | null;
}

/**
 * Builds a page from rows fetched with `limit + 1`: the extra row only proves a next page exists.
 */
export function toPage<Item>(
  rows: Item[],
  limit: number,
  cursorValuesOf: (item: Item) => CursorValues,
): Page<Item> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  const hasMore = rows.length > limit;
  return { items, nextCursor: hasMore && last ? encodeCursor(cursorValuesOf(last)) : null };
}
