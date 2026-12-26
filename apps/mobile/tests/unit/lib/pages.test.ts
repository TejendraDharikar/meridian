import { loadAllPages } from "@/lib/pages";

describe("loadAllPages", () => {
  it("follows the cursor until the last page", async () => {
    const loadPage = jest.fn(({ cursor }: { cursor?: string }) =>
      Promise.resolve(
        cursor === undefined
          ? { items: ["a", "b"], nextCursor: "next" }
          : { items: ["c"], nextCursor: null },
      ),
    );

    expect(await loadAllPages(loadPage)).toEqual(["a", "b", "c"]);
    expect(loadPage.mock.calls).toEqual([[{ limit: 100 }], [{ limit: 100, cursor: "next" }]]);
  });

  it("fails as a whole when a page fails, instead of returning half the list", async () => {
    const loadPage = jest
      .fn()
      .mockResolvedValueOnce({ items: ["a"], nextCursor: "next" })
      .mockRejectedValueOnce(new Error("offline"));

    await expect(loadAllPages(loadPage)).rejects.toThrow("offline");
  });
});
