import type { ConfigContext } from "expo/config";
import appConfig from "../../../app.config";
import appJson from "../../../app.json";

const context: ConfigContext = {
  projectRoot: "/app",
  staticConfigPath: null,
  packageJsonPath: null,
  config: { name: "Meridian", slug: "meridian" },
};

describe("the app's build settings", () => {
  function buildWith(nodeEnv: "development" | "production", webUrl: string) {
    // Changed in place: Expo's Babel preset keeps its own reference to process.env.
    jest.replaceProperty(process.env, "NODE_ENV", nodeEnv);
    jest.replaceProperty(process.env, "EXPO_PUBLIC_WEB_URL", webUrl);
    return appConfig(context);
  }

  afterEach(() => jest.restoreAllMocks());

  it("allow a local address while developing", () => {
    expect(buildWith("development", "http://192.168.1.5:3100").name).toBe("Meridian");
  });

  it("carry the contract's hash in a release for the live website", () => {
    expect(buildWith("production", "https://meridian.example").extra?.apiContractHash).toMatch(
      /^[0-9a-f]{16}$/,
    );
  });

  it.each(["http://192.168.1.5:3100", ""])('stop a release for the address "%s"', (webUrl) => {
    expect(() => buildWith("production", webUrl)).toThrow(/live website's https address/);
  });

  // expo-screen-capture starts watching for screenshots by itself on Android 14 and later, and a real
  // build without this permission crashes as it opens. Expo Go does not show that.
  it("keep the permission that hiding the app in recent apps needs", () => {
    expect(appJson.expo.android.blockedPermissions).not.toContain(
      "android.permission.DETECT_SCREEN_CAPTURE",
    );
  });
});
