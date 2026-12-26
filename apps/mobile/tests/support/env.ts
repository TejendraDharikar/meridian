// Runs before any module loads, so src/lib/config.ts reads a valid address in every test.
export const TEST_WEB_URL = "http://meridian.test";
process.env.EXPO_PUBLIC_WEB_URL = TEST_WEB_URL;
