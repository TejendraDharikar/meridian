import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PasswordField } from "@/components/ui/password-field";

describe("PasswordField", () => {
  it("hides the password until Show is pressed, then hides it again", async () => {
    render(<PasswordField label="Password" defaultValue="a-secret-phrase" />);
    const user = userEvent.setup();
    const input = screen.getByLabelText("Password");

    expect(input).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(input).toHaveValue("a-secret-phrase");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
  });

  it("does not submit the form when toggled", async () => {
    let submitted = false;
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submitted = true;
        }}
      >
        <PasswordField label="Password" />
      </form>,
    );

    await userEvent.setup().click(screen.getByRole("button", { name: "Show password" }));

    expect(submitted).toBe(false);
  });

  it("points the button at the input it controls", () => {
    render(<PasswordField label="Password" />);

    expect(screen.getByRole("button", { name: "Show password" })).toHaveAttribute(
      "aria-controls",
      screen.getByLabelText("Password").id,
    );
  });
});
