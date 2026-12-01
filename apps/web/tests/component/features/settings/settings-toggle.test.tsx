import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { SettingsToggle } from "@/features/settings/components/settings-toggle";
import { pathnameMock, routerMock } from "@tests/support/next-navigation-mock";

/** Stops jsdom from following the link, which it cannot do; the test moves the pathname itself. */
function stopNavigation(event: MouseEvent) {
  event.preventDefault();
}

describe("SettingsToggle", () => {
  it("opens Settings from any screen", () => {
    pathnameMock.current = "/today";

    render(<SettingsToggle />);

    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  it("closes Settings back to the exact screen it was opened from", async () => {
    window.history.replaceState(null, "", "/money?month=2026-10");
    pathnameMock.current = "/money";
    const { rerender } = render(<SettingsToggle />);
    document.addEventListener("click", stopNavigation);

    await userEvent.setup().click(screen.getByRole("link", { name: "Settings" }));
    pathnameMock.current = "/settings";
    rerender(<SettingsToggle />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Close settings" }));

    expect(routerMock.push).toHaveBeenCalledWith("/money?month=2026-10");
    document.removeEventListener("click", stopNavigation);
    window.history.replaceState(null, "", "/");
  });

  it("closes to Today when Settings was opened directly", async () => {
    pathnameMock.current = "/settings";

    render(<SettingsToggle />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Close settings" }));

    expect(routerMock.push).toHaveBeenCalledWith("/today");
  });
});
