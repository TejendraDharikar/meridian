import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ErrorScreen } from "@/components/error-screen";

describe("ErrorScreen", () => {
  it("explains the problem without details and retries on request", async () => {
    const retry = vi.fn();
    render(<ErrorScreen retry={retry} />);

    expect(screen.getByRole("heading", { name: "Something went wrong", level: 1 })).toBeVisible();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(retry).toHaveBeenCalledOnce();
  });
});
