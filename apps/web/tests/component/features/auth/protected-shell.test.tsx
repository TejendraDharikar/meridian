import { onlineManager } from "@tanstack/react-query";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS, TEST_USER } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";
import { ProtectedShell } from "@/features/auth/components/protected-shell";

const unauthorized = () =>
  HttpResponse.json(problem(401, "Unauthorized"), { status: 401, headers: PROBLEM_HEADERS });

describe("ProtectedShell", () => {
  it("shows a loading state, then the page with the user's name", async () => {
    server.use(http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)));
    renderWithProviders(<ProtectedShell>Secret page</ProtectedShell>);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    expect(await screen.findByText("Secret page")).toBeInTheDocument();
    expect(screen.getByText("Asha")).toBeInTheDocument();
  });

  it("never shows the page and reports an expired session when refresh fails", async () => {
    server.use(
      http.get(apiUrl("/v1/me"), unauthorized),
      http.post(apiUrl("/v1/auth/refresh"), unauthorized),
    );
    const { onSessionExpired } = renderWithProviders(<ProtectedShell>Secret page</ProtectedShell>);

    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalled();
    });
    expect(screen.queryByText("Secret page")).not.toBeInTheDocument();
  });

  it("offers a retry when the API is unreachable", async () => {
    server.use(http.get(apiUrl("/v1/me"), () => HttpResponse.error()));
    renderWithProviders(<ProtectedShell>Secret page</ProtectedShell>);

    expect(await screen.findByRole("alert")).toHaveTextContent("could not load your account");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("offline with no account saved on the device, shows the offline screen and calls nothing", () => {
    onlineManager.setOnline(false);
    // No /v1/me handler: any request would fail the test (msw-server is strict).
    renderWithProviders(<ProtectedShell>Secret page</ProtectedShell>);

    expect(screen.getByRole("heading", { name: "You're offline", level: 1 })).toBeVisible();
    expect(screen.queryByText("Secret page")).not.toBeInTheDocument();
  });

  it("links to Settings with a gear icon and no log out button in the header", async () => {
    server.use(http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)));
    renderWithProviders(<ProtectedShell>Secret page</ProtectedShell>);

    expect(await screen.findByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });
});
