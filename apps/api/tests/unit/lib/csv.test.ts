import { describe, expect, it } from "vitest";
import { toCsv } from "../../../src/lib/csv.js";

const BOM = String.fromCharCode(0xfeff);

describe("toCsv", () => {
  it("writes a byte order mark, a header and CRLF line ends", () => {
    expect(toCsv(["a", "b"], [["x", 1]])).toBe(`${BOM}a,b\r\nx,1\r\n`);
  });

  it("quotes commas, quotes and line breaks, doubling quotes", () => {
    const csv = toCsv(["text"], [["a,b"], ['say "hi"'], ["two\nlines"]]);

    expect(csv).toBe(`${BOM}text\r\n"a,b"\r\n"say ""hi"""\r\n"two\nlines"\r\n`);
  });

  it("writes null as an empty field and keeps non-Latin text", () => {
    expect(toCsv(["a", "b"], [[null, "नमस्ते"]])).toBe(`${BOM}a,b\r\n,नमस्ते\r\n`);
  });

  it("stops text from running as a spreadsheet formula, but leaves numbers alone", () => {
    const csv = toCsv(["cell"], [["=HYPERLINK(1)"], ["+1"], ["-2"], ["@SUM(A1)"], [-3], [2.5]]);

    expect(csv.split("\r\n").slice(1, -1)).toEqual([
      "'=HYPERLINK(1)",
      "'+1",
      "'-2",
      "'@SUM(A1)",
      "-3",
      "2.5",
    ]);
  });

  it("quotes a guarded formula that also holds a comma", () => {
    expect(toCsv(["cell"], [["=A1,B1"]])).toBe(`${BOM}cell\r\n"'=A1,B1"\r\n`);
  });
});
