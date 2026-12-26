import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { countDeviceDrafts, writeDeviceDraft } from "@/lib/device-drafts";
import { apiUrl } from "@tests/support/api-url";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

describe("LogoutButton", () => {
  it("asks before deleting a workout in progress, then removes it", async () => {
    server.use(http.post(apiUrl("/v1/auth/logout"), () => new HttpResponse(null, { status: 204 })));
    writeDeviceDraft("workout-a", { name: "Push day" });
    renderWithProviders(<LogoutButton />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Log out" }));
    expect(screen.getByText(/1 change hasn't been sent yet/)).toBeInTheDocument();
    expect(countDeviceDrafts()).toBe(1);

    await user.click(screen.getByRole("button", { name: "Log out anyway" }));
    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/login");
    });
    expect(countDeviceDrafts()).toBe(0);
  });
});
