import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  ResetCodeForm,
  ResetNewPasswordForm,
} from "@/features/auth/components/password-reset-steps";
import { apiUrl } from "@tests/support/api-url";
import { typeCode } from "@tests/support/code-boxes";
import { problem, PROBLEM_HEADERS, TEST_USER } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";

const EMAIL = "asha@example.com";

describe("ResetCodeForm (step 2)", () => {
  it("checks the code and moves on to the new password", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/verify"), async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<ResetCodeForm email={EMAIL} />);
    const user = userEvent.setup();

    await typeCode(user, "042917");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => {
      expect(routerMock.push).toHaveBeenCalledWith("/forgot-password/new-password");
    });
    expect(sentBody).toEqual({ email: EMAIL, code: "042917" });
  });

  it("links back to forgot password with the email to change it", () => {
    renderWithProviders(<ResetCodeForm email={EMAIL} />);

    expect(screen.getByRole("link", { name: "Change email" })).toHaveAttribute(
      "href",
      "/forgot-password?email=asha%40example.com",
    );
  });
});

describe("ResetNewPasswordForm (step 3)", () => {
  it("sets the new password and goes to Today", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/confirm"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(TEST_USER);
      }),
    );
    renderWithProviders(<ResetNewPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("New password"), "a-brand-new-password!");
    await user.click(screen.getByRole("button", { name: "Set new password" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/today");
    });
    expect(sentBody).toEqual({ password: "a-brand-new-password!" });
  });

  it("offers to start again from forgot password when the step has expired", async () => {
    server.use(
      http.post(apiUrl("/v1/auth/password-reset/confirm"), () =>
        HttpResponse.json(problem(401, "Unauthorized"), { status: 401, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<ResetNewPasswordForm />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("New password"), "a-brand-new-password!");
    await user.click(screen.getByRole("button", { name: "Set new password" }));

    expect(await screen.findByRole("link", { name: "Start again" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
  });
});
