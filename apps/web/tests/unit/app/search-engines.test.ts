import { afterEach, describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { structuredData } from "@/features/home/structured-data";

const SITE_URL = "https://meridian.example";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("with a public address", () => {
  it("lists only the public pages in the sitemap, and points search engines at it", () => {
    vi.stubEnv("SITE_URL", SITE_URL);

    expect(sitemap().map((page) => page.url)).toEqual([
      `${SITE_URL}/`,
      `${SITE_URL}/register`,
      `${SITE_URL}/login`,
      `${SITE_URL}/privacy`,
      `${SITE_URL}/delete-account`,
    ]);
    expect(robots()).toMatchObject({
      rules: { allow: "/", disallow: "/v1/" },
      sitemap: `${SITE_URL}/sitemap.xml`,
    });
  });

  it("refuses an address that is not a URL", () => {
    vi.stubEnv("SITE_URL", "meridian.example");

    expect(() => robots()).toThrow("SITE_URL");
  });
});

describe("without a public address", () => {
  it("asks search engines to stay away and lists nothing", () => {
    vi.stubEnv("SITE_URL", undefined);

    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(sitemap()).toEqual([]);
  });
});

describe("structuredData", () => {
  it("is JSON that cannot end the script tag it sits in", () => {
    const data = structuredData(`${SITE_URL}/</script>`);

    expect(data).not.toContain("<");
    expect(JSON.parse(data)).toMatchObject({ "@type": "WebApplication", name: "Meridian" });
  });
});
