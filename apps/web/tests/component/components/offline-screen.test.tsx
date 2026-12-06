import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OfflineScreen } from "@/components/offline-screen";

describe("OfflineScreen", () => {
  it("says the app is offline and loads the page again on request", async () => {
    const reload = vi.fn();
    render(<OfflineScreen reload={reload} />);

    expect(screen.getByRole("heading", { name: "You're offline", level: 1 })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(reload).toHaveBeenCalledOnce();
  });
});
