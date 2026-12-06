import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS, TEST_USER } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";
import { saveDataOnDevice, savedDataOnDevice } from "@tests/support/saved-data";
import { LoginForm } from "@/features/auth/components/login-form";

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
}

/** True when `element` comes after `reference` in the page. */
function isAfter(element: Element, reference: Element): boolean {
  return Boolean(reference.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING);
}

describe("LoginForm", () => {
  it("shows field errors and sends nothing when the form is empty", async () => {
    renderWithProviders(<LoginForm />);

    await userEvent.setup().click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("logs in and goes to Today", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/login"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(TEST_USER);
      }),
    );
    const { queryClient } = renderWithProviders(<LoginForm />);

    await fillAndSubmit("asha@example.com", "a-long-enough-password");

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/today");
    });
    expect(sentBody).toEqual({ email: "asha@example.com", password: "a-long-enough-password" });
    expect(
      queryClient
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    ).toContainEqual(TEST_USER);
  });

  it("drops whatever an earlier user left on this device", async () => {
    server.use(http.post(apiUrl("/v1/auth/login"), () => HttpResponse.json(TEST_USER)));
    const { queryClient } = renderWithProviders(<LoginForm />);
    queryClient.setQueryData(["get", "/v1/activities"], [{ title: "An earlier user's activity" }]);
    await saveDataOnDevice();

    await fillAndSubmit("asha@example.com", "a-long-enough-password");

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/today");
    });
    expect(queryClient.getQueryData(["get", "/v1/activities"])).toBeUndefined();
    expect(await savedDataOnDevice()).toBeUndefined();
  });

  it("shows the API's message for wrong credentials and stays on the page", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/login"), () =>
        HttpResponse.json(
          problem(401, "Unauthorized", { detail: "Email or password is incorrect" }),
          {
            status: 401,
            headers: PROBLEM_HEADERS,
          },
        ),
      ),
    );
    renderWithProviders(<LoginForm />);

    await fillAndSubmit("asha@example.com", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect");
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("explains rate limiting below the password field", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/login"), () =>
        HttpResponse.json(
          problem(429, "Too Many Requests", {
            detail: "Too many attempts. Try again in 12 minutes.",
          }),
          { status: 429, headers: { ...PROBLEM_HEADERS, "Retry-After": "60" } },
        ),
      ),
    );
    renderWithProviders(<LoginForm />);

    await fillAndSubmit("asha@example.com", "any-password");

    const note = await screen.findByRole("alert");
    expect(note).toHaveTextContent("Too many attempts. Try again in 12 minutes.");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(isAfter(note, screen.getByLabelText("Password"))).toBe(true);
  });

  it("links to the forgot password page", () => {
    renderWithProviders(<LoginForm />);

    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });
});
