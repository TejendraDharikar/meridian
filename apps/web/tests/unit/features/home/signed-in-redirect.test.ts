import { describe, expect, it, vi } from "vitest";
import { SIGNED_IN_REDIRECT_SCRIPT } from "@/features/home/signed-in-redirect";
import { SAVED_DATA_KEY } from "@/lib/saved-data-key";
import { createSavedDataOptions } from "@/lib/saved-data";
import { QueryClient, dehydrate } from "@tanstack/react-query";

/** Runs the script as the browser would, and says where it sent the visitor. */
function runScript(localStorage: Pick<Storage, "getItem">): string | undefined {
  const replace = vi.fn<(path: string) => void>();
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the script is ours, built from constants
  const script = new Function("localStorage", "location", SIGNED_IN_REDIRECT_SCRIPT);
  Reflect.apply(script, undefined, [localStorage, { replace }]);
  return replace.mock.calls[0]?.[0];
}

/** Saves a cache holding one query the way the app does. */
async function saveQuery(path: string): Promise<void> {
  const client = new QueryClient();
  client.setQueryData(["get", path], { id: "1" });
  await createSavedDataOptions().persister.persistClient({
    buster: "",
    timestamp: Date.now(),
    clientState: dehydrate(client),
  });
}

describe("SIGNED_IN_REDIRECT_SCRIPT", () => {
  it("sends someone signed in on this device to Today", async () => {
    await saveQuery("/v1/me");

    expect(localStorage.getItem(SAVED_DATA_KEY)).not.toBeNull();
    expect(runScript(localStorage)).toBe("/today");
  });

  it("leaves visitors on the home page", async () => {
    expect(runScript(localStorage)).toBeUndefined();

    await saveQuery("/v1/other");
    expect(runScript(localStorage)).toBeUndefined();
  });

  it("leaves people on the home page where storage is blocked", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(runScript(blocked)).toBeUndefined();
  });
});
