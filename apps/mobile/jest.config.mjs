import expoPreset from "jest-expo/android/jest-preset.js";

// jest-expo transforms only the packages it lists; uuid ships ES modules only, so it joins them.
const [expoPackagesPattern, ...otherIgnorePatterns] = expoPreset.transformIgnorePatterns;
const ESM_ONLY_PACKAGES = ["uuid"];

// Whole screens typed into letter by letter take over 3 seconds; a busy computer needs more than the
// usual 5. Nothing waits this long in a test that passes.
const TEST_TIMEOUT_MS = 15_000;

/** Unit and component tests run in Node with Expo's preset, which mocks the native modules. */
export default {
  preset: "jest-expo/android",
  testTimeout: TEST_TIMEOUT_MS,
  roots: ["<rootDir>/tests"],
  setupFiles: ["<rootDir>/tests/support/env.ts"],
  setupFilesAfterEnv: ["<rootDir>/tests/support/setup.ts"],
  transformIgnorePatterns: [
    expoPackagesPattern.replace("(?!(", `(?!(${ESM_ONLY_PACKAGES.join("|")}|`),
    ...otherIgnorePatterns,
  ],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@tests/(.*)$": "<rootDir>/tests/$1",
    // Native modules Expo's preset does not mock; each package ships its own Jest mock.
    "^@react-native-community/netinfo$":
      "<rootDir>/node_modules/@react-native-community/netinfo/jest/netinfo-mock.js",
    "^@react-native-async-storage/async-storage$":
      "<rootDir>/node_modules/@react-native-async-storage/async-storage/jest/async-storage-mock.js",
  },
};
