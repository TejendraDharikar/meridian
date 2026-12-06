import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RegisterServiceWorker } from "@/components/register-service-worker";
import { SERVICE_WORKER_URL } from "@/lib/offline";

type Register = ServiceWorkerContainer["register"];

/** jsdom has no service workers, so tests add a container with only `register`. */
function stubServiceWorkers(register: Register) {
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { register } });
}

/** Unhandled rejections surface after pending callbacks; one timer turn lets them run. */
function flushPendingCallbacks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

afterEach(() => {
  vi.unstubAllEnvs();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("RegisterServiceWorker", () => {
  it("installs the service worker for the whole site in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    // Never settles: only the call matters here, and no fake registration object is needed.
    const register = vi.fn<Register>(() => new Promise(() => undefined));
    stubServiceWorkers(register);

    render(<RegisterServiceWorker />);

    expect(register).toHaveBeenCalledWith(SERVICE_WORKER_URL, {
      scope: "/",
      updateViaCache: "none",
    });
  });

  it("does nothing outside production, so development never serves stale code", () => {
    const register = vi.fn<Register>();
    stubServiceWorkers(register);

    render(<RegisterServiceWorker />);

    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing in a browser without service workers", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(() => render(<RegisterServiceWorker />)).not.toThrow();
  });

  it("keeps the app running when the browser refuses the worker", async () => {
    vi.stubEnv("NODE_ENV", "production");
    // A plain function, not vi.fn: a mock records how its promise settles, which handles the
    // rejection itself and would hide a missing catch.
    stubServiceWorkers(() => Promise.reject(new Error("blocked")));
    const onUnhandledRejection = vi.fn();
    process.on("unhandledRejection", onUnhandledRejection);

    try {
      render(<RegisterServiceWorker />);
      await flushPendingCallbacks();
      expect(onUnhandledRejection).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", onUnhandledRejection);
    }
  });
});
