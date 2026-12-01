import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RowActions } from "@/components/ui/row-actions";

describe("RowActions", () => {
  it("names each button for screen readers and calls the right handler", async () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <RowActions
        editLabel="Edit Morning run"
        deleteLabel="Delete Morning run"
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Edit Morning run" }));
    await user.click(screen.getByRole("button", { name: "Delete Morning run" }));

    expect(onEdit).toHaveBeenCalledOnce();
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("never submits a surrounding form", () => {
    render(
      <RowActions editLabel="Edit" deleteLabel="Delete" onEdit={vi.fn()} onDelete={vi.fn()} />,
    );

    screen.getAllByRole("button").forEach((button) => {
      expect(button).toHaveAttribute("type", "button");
    });
  });
});
