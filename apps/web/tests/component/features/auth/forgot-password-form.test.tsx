import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

describe("ForgotPasswordForm", () => {
  it("requests a code and moves on to choosing a new password", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/request"), () =>
        HttpResponse.json({ email: "asha@example.com" }, { status: 202 }),
      ),
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Email"), "Asha@Example.com");
    await user.click(screen.getByRole("button", { name: "Send code" }));

    await waitFor(() => {
      expect(routerMock.push).toHaveBeenCalledWith(
        "/forgot-password/verify?email=asha%40example.com",
      );
    });
  });

  it("keeps the form, clears the email and offers sign-up when no account uses it", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/request"), () =>
        HttpResponse.json(problem(404, "Not Found"), { status: 404, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Email"), "nobody@example.com");
    await user.click(screen.getByRole("button", { name: "Send code" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't find an account for nobody@example.com.",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByRole("link", { name: "create a new account" })).toHaveAttribute(
      "href",
      "/register?email=nobody%40example.com",
    );
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it("shows the rate limit message below the email field and keeps the email", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/request"), () =>
        HttpResponse.json(
          problem(429, "Too Many Requests", {
            detail: "Too many attempts. Try again in 5 minutes.",
          }),
          { status: 429, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<ForgotPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Email"), "asha@example.com");
    await user.click(screen.getByRole("button", { name: "Send code" }));

    const note = await screen.findByRole("alert");
    expect(note).toHaveTextContent("Too many attempts. Try again in 5 minutes.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByLabelText("Email")).toHaveValue("asha@example.com");
    expect(
      screen.getByLabelText("Email").compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("requires a valid email", async () => {
    renderWithProviders(<ForgotPasswordForm />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Send code" }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
  });
});
