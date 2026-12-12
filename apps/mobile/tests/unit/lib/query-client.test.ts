import { createQueryClient } from "@/lib/query-client";

describe("createQueryClient", () => {
  const retry = createQueryClient().getDefaultOptions().queries?.retry;
  if (typeof retry !== "function") throw new Error("expected a retry function");

  it("retries a dropped connection a couple of times", () => {
    const dropped = new TypeError("Network request failed");
    expect(retry(0, dropped)).toBe(true);
    expect(retry(2, dropped)).toBe(false);
  });

  it("does not retry the server's own answer", () => {
    const notFound = Object.assign(new Error("Not Found"), { status: 404, title: "Not Found" });
    expect(retry(0, notFound)).toBe(false);
  });
});
