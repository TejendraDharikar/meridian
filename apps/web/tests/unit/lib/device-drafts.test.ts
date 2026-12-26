import { afterEach, describe, expect, it, vi } from "vitest";
import {
  countDeviceDrafts,
  forgetDeviceDrafts,
  readDeviceDraft,
  writeDeviceDraft,
} from "@/lib/device-drafts";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("device drafts", () => {
  it("keeps, counts and removes drafts", () => {
    writeDeviceDraft("workout-a", { name: "Push day" });

    expect(readDeviceDraft("workout-a")).toEqual({ name: "Push day" });
    expect(countDeviceDrafts()).toBe(1);

    writeDeviceDraft("workout-a", null);
    expect(readDeviceDraft("workout-a")).toBeNull();
    expect(countDeviceDrafts()).toBe(0);
  });

  it("forgets only drafts", () => {
    localStorage.setItem("meridian-theme", "dark");
    writeDeviceDraft("workout-a", { name: "Push day" });
    writeDeviceDraft("workout-b", { name: "Leg day" });

    forgetDeviceDrafts();

    expect(countDeviceDrafts()).toBe(0);
    expect(localStorage.getItem("meridian-theme")).toBe("dark");
  });

  it("reads damaged text as no draft", () => {
    localStorage.setItem("meridian-draft-workout-a", "{oops");

    expect(readDeviceDraft("workout-a")).toBeNull();
  });

  it("does nothing where storage is blocked", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("Storage is blocked", "SecurityError");
    });

    writeDeviceDraft("workout-a", { name: "Push day" });
    forgetDeviceDrafts();

    expect(readDeviceDraft("workout-a")).toBeNull();
    expect(countDeviceDrafts()).toBe(0);
  });
});
