import { createSessionKeeper } from "@/lib/session";
import { createFakeSecureStorage, makeSession } from "@tests/support/session";

const SESSION_KEY = "meridian.session";

describe("createSessionKeeper", () => {
  it("loads the stored session into memory", async () => {
    const session = makeSession();
    const { storage } = createFakeSecureStorage({ [SESSION_KEY]: JSON.stringify(session) });
    const keeper = createSessionKeeper(storage);

    expect(await keeper.load()).toEqual(session);
    expect(keeper.current()).toEqual(session);
  });

  it("starts signed out when nothing is stored", async () => {
    const keeper = createSessionKeeper(createFakeSecureStorage().storage);

    expect(await keeper.load()).toBeUndefined();
  });

  it.each([
    ["not JSON", "{oops"],
    ["missing a token", JSON.stringify({ ...makeSession(), refreshToken: "" })],
    [
      "past its refresh token's expiry",
      JSON.stringify(makeSession("old", { refreshTokenExpiresAt: "2020-01-01T00:00:00.000Z" })),
    ],
  ])("deletes a stored copy that is %s", async (_case, stored) => {
    const { storage, items } = createFakeSecureStorage({ [SESSION_KEY]: stored });
    const keeper = createSessionKeeper(storage);

    expect(await keeper.load()).toBeUndefined();
    expect(items.has(SESSION_KEY)).toBe(false);
  });

  it("stores a saved session and tells subscribers", async () => {
    const { storage, items } = createFakeSecureStorage();
    const keeper = createSessionKeeper(storage);
    const listener = jest.fn();
    keeper.subscribe(listener);

    const session = makeSession();

    await keeper.save(session);

    expect(items.get(SESSION_KEY)).toBe(JSON.stringify(session));
    expect(keeper.current()?.accessToken).toBe("access-first");
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("forgets the session in memory and in storage when cleared", async () => {
    const { storage, items } = createFakeSecureStorage();
    const keeper = createSessionKeeper(storage);
    await keeper.save(makeSession());
    const listener = jest.fn();
    const unsubscribe = keeper.subscribe(listener);

    await keeper.clear();
    unsubscribe();
    await keeper.save(makeSession("second"));

    expect(listener).toHaveBeenCalledTimes(1);
    expect(items.get(SESSION_KEY)).toContain("access-second");
  });

  it("signs out in memory even when storage fails to delete", async () => {
    const { storage } = createFakeSecureStorage();
    const keeper = createSessionKeeper({
      ...storage,
      deleteItemAsync: () => Promise.reject(new Error("Keystore unavailable")),
    });
    await keeper.save(makeSession());

    await expect(keeper.clear()).rejects.toThrow("Keystore unavailable");
    expect(keeper.current()).toBeUndefined();
  });
});
