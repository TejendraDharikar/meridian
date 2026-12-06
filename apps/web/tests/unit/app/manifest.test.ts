import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";
import { HOME_PATH } from "@/features/auth/routes";

const PUBLIC_DIRECTORY = path.resolve(import.meta.dirname, "../../../public");

describe("manifest", () => {
  it("opens Today full screen once installed", () => {
    expect(manifest()).toMatchObject({ start_url: HOME_PATH, scope: "/", display: "standalone" });
  });

  it("offers the icons Android and Chrome ask for, including a maskable one", () => {
    const icons = (manifest().icons ?? []).map(
      (icon) => `${icon.sizes ?? ""} ${icon.purpose ?? ""}`,
    );

    expect(icons).toEqual(
      expect.arrayContaining(["192x192 any", "512x512 any", "512x512 maskable"]),
    );
  });

  it("points every icon at a file in public/", () => {
    for (const icon of manifest().icons ?? []) {
      expect(existsSync(`${PUBLIC_DIRECTORY}${icon.src}`), icon.src).toBe(true);
    }
  });
});
