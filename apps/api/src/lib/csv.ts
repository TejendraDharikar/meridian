/**
 * CSV per RFC 4180: comma-separated, CRLF line ends, fields quoted when they hold a comma, quote,
 * or line break, and quotes doubled inside quoted fields.
 */

/** A string is user text and gets the formula guard; numbers are written as they are. */
export type CsvCell = string | number | null;

const LINE_END = "\r\n";
/** Lets Excel detect UTF-8, so Devanagari and other non-Latin text opens correctly. */
const UTF8_BYTE_ORDER_MARK = String.fromCharCode(0xfeff);
const NEEDS_QUOTES = /[",\r\n]/;
/**
 * Spreadsheets run a cell that starts with one of these as a formula, which a crafted title could
 * abuse ("CSV injection"). An apostrophe makes the app treat it as text.
 */
const FORMULA_TRIGGER = /^[=+\-@\t\r]/;

/** Neutralises formula triggers in user text; leaves numbers alone so -3 stays a number. */
function toFieldText(cell: CsvCell): string {
  if (cell === null) return "";
  if (typeof cell === "number") return String(cell);
  return FORMULA_TRIGGER.test(cell) ? `'${cell}` : cell;
}

function quoteIfNeeded(text: string): string {
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function toLine(cells: readonly CsvCell[]): string {
  return cells.map((cell) => quoteIfNeeded(toFieldText(cell))).join(",");
}

/** A whole CSV file: byte order mark, header row, then one line per row. */
export function toCsv(header: readonly string[], rows: readonly (readonly CsvCell[])[]): string {
  const lines = [header, ...rows].map(toLine);
  return UTF8_BYTE_ORDER_MARK + lines.join(LINE_END) + LINE_END;
}
