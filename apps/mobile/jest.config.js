/** Unit and component tests run in Node with Expo's preset, which mocks the native modules. */
module.exports = {
  preset: "jest-expo/android",
  roots: ["<rootDir>/tests"],
  setupFiles: ["<rootDir>/tests/support/env.ts"],
  setupFilesAfterEnv: ["<rootDir>/tests/support/setup.ts"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@tests/(.*)$": "<rootDir>/tests/$1",
  },
};
