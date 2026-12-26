import { createDeviceRecord, WORKOUT_DRAFT_KEY } from "@/lib/device-record";
import { createFakeDeviceStorage } from "@tests/support/device-storage";

describe("createDeviceRecord", () => {
  it("keeps the newest record, and removes it", async () => {
    const { storage, items } = createFakeDeviceStorage();
    const draft = createDeviceRecord(storage, WORKOUT_DRAFT_KEY);

    void draft.write({ name: "Push" });
    await draft.write({ name: "Push day" });
    expect(await draft.read()).toEqual({ name: "Push day" });

    await draft.write(null);
    expect(await draft.read()).toBeNull();
    expect(items.has(WORKOUT_DRAFT_KEY)).toBe(false);
  });

  it("reads damaged text as no record", async () => {
    const { storage, items } = createFakeDeviceStorage();
    items.set(WORKOUT_DRAFT_KEY, "{oops");

    expect(await createDeviceRecord(storage, WORKOUT_DRAFT_KEY).read()).toBeNull();
  });

  it("keeps working after a write that failed", async () => {
    const { storage } = createFakeDeviceStorage();
    const setItem = jest.spyOn(storage, "setItem").mockRejectedValueOnce(new Error("Full"));
    const draft = createDeviceRecord(storage, WORKOUT_DRAFT_KEY);

    await draft.write({ name: "Push" });
    await draft.write({ name: "Pull" });

    expect(setItem).toHaveBeenCalledTimes(2);
    expect(await draft.read()).toEqual({ name: "Pull" });
  });
});
