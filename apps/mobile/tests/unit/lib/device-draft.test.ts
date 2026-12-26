import { createDeviceDraft, DEVICE_DRAFT_KEY } from "@/lib/device-draft";
import { createFakeDeviceStorage } from "@tests/support/device-storage";

describe("createDeviceDraft", () => {
  it("keeps the newest draft, and removes it", async () => {
    const { storage, items } = createFakeDeviceStorage();
    const draft = createDeviceDraft(storage);

    void draft.write({ name: "Push" });
    await draft.write({ name: "Push day" });
    expect(await draft.read()).toEqual({ name: "Push day" });

    await draft.write(null);
    expect(await draft.read()).toBeNull();
    expect(items.has(DEVICE_DRAFT_KEY)).toBe(false);
  });

  it("reads damaged text as no draft", async () => {
    const { storage, items } = createFakeDeviceStorage();
    items.set(DEVICE_DRAFT_KEY, "{oops");

    expect(await createDeviceDraft(storage).read()).toBeNull();
  });

  it("keeps working after a write that failed", async () => {
    const { storage } = createFakeDeviceStorage();
    const setItem = jest.spyOn(storage, "setItem").mockRejectedValueOnce(new Error("Full"));
    const draft = createDeviceDraft(storage);

    await draft.write({ name: "Push" });
    await draft.write({ name: "Pull" });

    expect(setItem).toHaveBeenCalledTimes(2);
    expect(await draft.read()).toEqual({ name: "Pull" });
  });
});
