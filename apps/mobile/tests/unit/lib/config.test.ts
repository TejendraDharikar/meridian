import { readConfig } from "@/lib/config";

describe("readConfig", () => {
  it("keeps the website's address without a trailing slash", () => {
    expect(readConfig({ EXPO_PUBLIC_WEB_URL: "https://meridian.example/" })).toEqual({
      webUrl: "https://meridian.example",
    });
  });

  it("accepts the emulator's address for this computer", () => {
    expect(readConfig({ EXPO_PUBLIC_WEB_URL: "http://10.0.2.2:3000" }).webUrl).toBe(
      "http://10.0.2.2:3000",
    );
  });

  it("names the setting when it is missing", () => {
    expect(() => readConfig({})).toThrow(/EXPO_PUBLIC_WEB_URL/);
  });

  it("refuses an address that is not a website", () => {
    expect(() => readConfig({ EXPO_PUBLIC_WEB_URL: "ftp://meridian.example" })).toThrow(
      /must be the website's http\(s\) URL/,
    );
  });
});
