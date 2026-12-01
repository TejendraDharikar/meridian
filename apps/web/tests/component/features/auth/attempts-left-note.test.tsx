import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { AttemptsLeftNote } from "@/features/auth/components/attempts-left-note";
import { LoginForm } from "@/features/auth/components/login-form";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

/** A failed login whose response reports `remaining` sign-in attempts left. */
function failLoginWithAttemptsLeft(remaining: number) {
  server.use(
    http.post(apiUrl("/v1/auth/login"), () =>
      HttpResponse.json(problem(401, "Unauthorized"), {
        status: 401,
        headers: { ...PROBLEM_HEADERS, RateLimit: `"credentials"; r=${remaining}; t=530` },
      }),
    ),
  );
}

async function logInOnce() {
  renderWithProviders(
    <>
      <LoginForm />
      <AttemptsLeftNote />
    </>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), "asha@example.com");
  await user.type(screen.getByLabelText("Password"), "wrong-password");
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

describe("AttemptsLeftNote", () => {
  it("warns how many attempts are left and when the count resets", async () => {
    failLoginWithAttemptsLeft(2);

    await logInOnce();

    expect(
      await screen.findByText("2 attempts left. The count resets in 9 minutes."),
    ).toBeInTheDocument();
  });

  it("stays quiet while plenty of attempts are left", async () => {
    failLoginWithAttemptsLeft(10);

    await logInOnce();

    await screen.findByRole("alert");
    expect(screen.queryByText(/attempts? left/)).not.toBeInTheDocument();
  });
});
