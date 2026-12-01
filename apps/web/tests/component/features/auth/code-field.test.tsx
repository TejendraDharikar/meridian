import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CodeField } from "@/features/auth/components/code-field";

function box(position: number): HTMLElement {
  return screen.getByLabelText(`Digit ${position} of 6`);
}

function renderCodeField() {
  const onChange = vi.fn<(code: string) => void>();
  render(<CodeField onChange={onChange} />);
  return { onChange, user: userEvent.setup() };
}

describe("CodeField", () => {
  it("is one labelled group of six numeric boxes, autofill on the first", () => {
    renderCodeField();

    const group = screen.getByRole("group", { name: "6-digit code" });
    expect(group.querySelectorAll("input")).toHaveLength(6);
    expect(box(1)).toHaveAttribute("autocomplete", "one-time-code");
    expect(box(1)).toHaveAttribute("inputmode", "numeric");
  });

  it("moves to the next box while typing and reports the whole code", async () => {
    const { onChange, user } = renderCodeField();

    await user.click(box(1));
    await user.keyboard("042917");

    expect(onChange).toHaveBeenLastCalledWith("042917");
    expect(box(6)).toHaveFocus();
  });

  it("ignores letters", async () => {
    const { onChange, user } = renderCodeField();

    await user.click(box(1));
    await user.keyboard("a4");

    expect(onChange).toHaveBeenLastCalledWith("4");
    expect(box(2)).toHaveFocus();
  });

  it("Backspace on an empty box clears the previous one and moves back", async () => {
    const { onChange, user } = renderCodeField();

    await user.click(box(1));
    await user.keyboard("12");
    await user.keyboard("{Backspace}");

    expect(onChange).toHaveBeenLastCalledWith("1");
    expect(box(2)).toHaveFocus();
    expect(box(2)).toHaveValue("");
  });

  it("fills every box from a pasted code, skipping spaces", async () => {
    const { onChange, user } = renderCodeField();

    await user.click(box(1));
    await user.paste("042 917");

    expect(onChange).toHaveBeenLastCalledWith("042917");
    expect(box(6)).toHaveValue("7");
  });

  it("links the error to the group and marks the boxes invalid", () => {
    render(<CodeField onChange={vi.fn()} error="Enter the 6-digit code from the email" />);

    expect(screen.getByRole("group", { name: "6-digit code" })).toHaveAccessibleDescription(
      "Enter the 6-digit code from the email",
    );
    expect(box(3)).toHaveAttribute("aria-invalid", "true");
  });
});
