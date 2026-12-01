import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignUpCodeForm, SignUpPasswordForm } from "@/features/auth/components/sign-up-steps";
import { apiUrl } from "@tests/support/api-url";
import { typeCode } from "@tests/support/code-boxes";
import { problem, PROBLEM_HEADERS, TEST_USER } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

const EMAIL = "asha@example.com";

afterEach(() => {
  vi.useRealTimers();
});

describe("SignUpCodeForm (step 2)", () => {
  it("shows no email field, offers to change the email and asks for exactly 6 digits", async () => {
    renderWithProviders(<SignUpCodeForm email={EMAIL} />);
    const user = userEvent.setup();

    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Change email" })).toHaveAttribute(
      "href",
      "/register?email=asha%40example.com",
    );
    await typeCode(user, "12a");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText("Enter the 6-digit code from the email")).toBeInTheDocument();
  });

  it("offers to start again when the page has no email", () => {
    renderWithProviders(<SignUpCodeForm email="" />);

    expect(screen.getByRole("link", { name: "Start again" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("group", { name: "6-digit code" })).not.toBeInTheDocument();
  });

  it("checks the code and moves on to choosing a password", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/verify-email"), async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<SignUpCodeForm email={EMAIL} />);
    const user = userEvent.setup();

    await typeCode(user, "042917");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => {
      expect(routerMock.push).toHaveBeenCalledWith("/register/password");
    });
    expect(sentBody).toEqual({ email: EMAIL, code: "042917" });
  });

  it("shows a wrong code next to the code field and stays on the step", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/verify-email"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [{ path: "/body/code", message: "is incorrect or has expired" }],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<SignUpCodeForm email={EMAIL} />);
    const user = userEvent.setup();

    await typeCode(user, "000000");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(await screen.findByText(/incorrect or has expired/)).toBeInTheDocument();
    expect(screen.getByLabelText("Digit 1 of 6")).toHaveAttribute("aria-invalid", "true");
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it("shows the rate limit message below the code boxes", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/verify-email"), () =>
        HttpResponse.json(
          problem(429, "Too Many Requests", {
            detail: "Too many attempts. Try again in 3 minutes.",
          }),
          { status: 429, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<SignUpCodeForm email={EMAIL} />);
    const user = userEvent.setup();

    await typeCode(user, "042917");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    const note = await screen.findByRole("alert");
    expect(note).toHaveTextContent("Too many attempts. Try again in 3 minutes.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(
      screen.getByLabelText("Digit 6 of 6").compareDocumentPosition(note) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("lets the user ask for a new code once the minute is up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let resendBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/verify-email/resend"), async ({ request }) => {
        resendBody = await request.json();
        return HttpResponse.json({ email: EMAIL }, { status: 202 });
      }),
    );
    renderWithProviders(<SignUpCodeForm email={EMAIL} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });

    expect(screen.getByRole("button", { name: /Send a new code in 60s/ })).toBeDisabled();
    for (let second = 0; second < 60; second++) {
      await act(() => vi.advanceTimersByTimeAsync(1000));
    }
    await user.click(screen.getByRole("button", { name: "Send a new code" }));

    expect(await screen.findByText(/a new code is on its way/)).toBeInTheDocument();
    expect(resendBody).toEqual({ email: EMAIL });
    expect(screen.getByRole("button", { name: /Send a new code in 60s/ })).toBeDisabled();
  });
});

describe("SignUpPasswordForm (step 3)", () => {
  it("requires at least 12 characters", async () => {
    renderWithProviders(<SignUpPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Password"), "short");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Use at least 12 characters")).toBeInTheDocument();
  });

  it("creates the account and goes to Today", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/complete-registration"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(TEST_USER);
      }),
    );
    renderWithProviders(<SignUpPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Password"), "a-long-enough-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/today");
    });
    expect(sentBody).toEqual({ password: "a-long-enough-password" });
  });

  it("offers to start again when the 15-minute step has expired", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/complete-registration"), () =>
        HttpResponse.json(problem(401, "Unauthorized"), { status: 401, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<SignUpPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Password"), "a-long-enough-password");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This step has expired");
    expect(screen.getByRole("link", { name: "Start again" })).toHaveAttribute("href", "/register");
  });
});
