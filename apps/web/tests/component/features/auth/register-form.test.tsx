import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";
import { RegisterForm } from "@/features/auth/components/register-form";

async function fillAndSubmit(email = "asha@example.com") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Name"), "Asha");
  await user.type(screen.getByLabelText("Email"), email);
  await user.click(screen.getByRole("button", { name: "Continue" }));
}

describe("RegisterForm", () => {
  it("asks only for name and email; the password comes after the code", async () => {
    renderWithProviders(<RegisterForm />);

    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    await fillAndSubmit("not-an-email");

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
  });

  it("sends name, email and the browser's time zone, then asks for the emailed code", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/register"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({ email: "asha@example.com" }, { status: 202 });
      }),
    );
    renderWithProviders(<RegisterForm />);

    await fillAndSubmit();

    await waitFor(() => {
      expect(routerMock.push).toHaveBeenCalledWith("/register/verify?email=asha%40example.com");
    });
    expect(sentBody).toEqual({
      displayName: "Asha",
      email: "asha@example.com",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("offers to log in when the email is already registered", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/register"), () =>
        HttpResponse.json(problem(409, "Conflict"), { status: 409, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<RegisterForm />);

    await fillAndSubmit();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("already exists");
    expect(screen.getByRole("link", { name: "Log in instead" })).toHaveAttribute("href", "/login");
  });

  it("shows server field errors next to the field", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/register"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [{ path: "/body/email", message: 'must match format "email"' }],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<RegisterForm />);

    await fillAndSubmit();

    expect(await screen.findByText('must match format "email"')).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
