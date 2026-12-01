import { describe, expect, it, vi } from "vitest";
import { createAuthAttemptsStore, parseAuthAttempts } from "@/lib/auth-attempts";

describe("parseAuthAttempts", () => {
  it("reads the attempts left and the reset time of the credentials policy", () => {
    expect(parseAuthAttempts('"credentials"; r=3; t=540')).toEqual({
      remaining: 3,
      resetSeconds: 540,
    });
  });

  it("ignores other policies, a missing header and malformed values", () => {
    expect(parseAuthAttempts('"refresh"; r=3; t=540')).toBeUndefined();
    expect(parseAuthAttempts(null)).toBeUndefined();
    expect(parseAuthAttempts('"credentials"; r=lots; t=540')).toBeUndefined();
    expect(parseAuthAttempts('"credentials"; t=540')).toBeUndefined();
  });
});

describe("createAuthAttemptsStore", () => {
  it("keeps the latest reported attempts and tells subscribers", () => {
    const store = createAuthAttemptsStore();
    const listener = vi.fn();
    store.subscribe(listener);

    store.recordResponse(
      new Response(null, { headers: { RateLimit: '"credentials"; r=2; t=60' } }),
    );

    expect(store.get()).toEqual({ remaining: 2, resetSeconds: 60 });
    expect(listener).toHaveBeenCalledOnce();
  });

  it("keeps the last value when a response has no credentials header", () => {
    const store = createAuthAttemptsStore();
    store.recordResponse(
      new Response(null, { headers: { RateLimit: '"credentials"; r=2; t=60' } }),
    );

    store.recordResponse(new Response(null));

    expect(store.get()).toEqual({ remaining: 2, resetSeconds: 60 });
  });
});
