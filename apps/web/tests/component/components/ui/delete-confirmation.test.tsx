import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";

function renderConfirmation(errorMessage?: string) {
  const onConfirm = vi.fn();
  render(
    <DeleteConfirmation
      label="Delete Morning run?"
      isPending={false}
      errorMessage={errorMessage}
      onConfirm={onConfirm}
      onCancel={vi.fn()}
    >
      Delete “Morning run”?
    </DeleteConfirmation>,
  );
  return { onConfirm };
}

function reduceMotion(matches: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DeleteConfirmation", () => {
  it("lets the row slide out before deleting", async () => {
    reduceMotion(false);
    const { onConfirm } = renderConfirmation();

    await userEvent.setup().click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.getByRole("group", { name: "Delete Morning run?" }).className).toContain(
      "animate-row-out",
    );
    await vi.waitFor(() => {
      expect(onConfirm).toHaveBeenCalledOnce();
    });
  });

  it("deletes at once when the user asked for less motion", async () => {
    reduceMotion(true);
    const { onConfirm } = renderConfirmation();

    await userEvent.setup().click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("stays visible after a failed delete and retries at once", async () => {
    reduceMotion(false);
    const { onConfirm } = renderConfirmation("Could not delete. Please try again.");

    await userEvent.setup().click(screen.getByRole("button", { name: "Delete" }));

    expect(onConfirm).toHaveBeenCalledOnce();
    expect(screen.getByRole("group", { name: "Delete Morning run?" }).className).not.toContain(
      "animate-row-out",
    );
  });
});
