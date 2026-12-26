import { expect } from "vitest";

/** Matches the device-made UUID v7 a new activity or transaction is sent with (ADR 0025). */
export const ANY_CLIENT_ID: unknown = expect.stringMatching(
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
);
