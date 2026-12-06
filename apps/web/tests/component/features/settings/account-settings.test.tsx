import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { AccountSettings } from "@/features/settings/components/account-settings";
import { apiUrl } from "@tests/support/api-url";
import { typeCode } from "@tests/support/code-boxes";
import { problem, PROBLEM_HEADERS, TEST_USER } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";
import { saveDataOnDevice, savedDataOnDevice } from "@tests/support/saved-data";

const CURRENT_PASSWORD = "a-long-enough-password";
const NEW_PASSWORD = "a-brand-new-password!";

function wrongPassword(field: string) {
  return HttpResponse.json(
    problem(400, "Bad Request", {
      detail: "That password is incorrect.",
      errors: [{ path: `/body/${field}`, message: "is incorrect" }],
    }),
    { status: 400, headers: PROBLEM_HEADERS },
  );
}

beforeEach(() => {
  server.use(http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)));
});

async function openRow(changeLabel: string) {
  const user = userEvent.setup();
  renderWithProviders(<AccountSettings />);
  await user.click(await screen.findByRole("button", { name: changeLabel }));
  return user;
}

describe("AccountSettings", () => {
  it("shows the name and email, and hides the password", async () => {
    renderWithProviders(<AccountSettings />);

    expect(await screen.findByText(TEST_USER.displayName)).toBeInTheDocument();
    expect(screen.getByText(TEST_USER.email)).toBeInTheDocument();
    expect(screen.getByLabelText("Hidden")).toBeInTheDocument();
  });

  it("renames the account and confirms it", async () => {
    let sentBody: unknown;
    server.use(
      http.patch(apiUrl("/v1/me"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({ ...TEST_USER, displayName: "Asha K" });
      }),
    );
    const user = await openRow("Change name");
    const form = screen.getByRole("form", { name: "Change name" });

    await user.clear(within(form).getByLabelText("Name"));
    await user.type(within(form).getByLabelText("Name"), "Asha K");
    await user.click(within(form).getByRole("button", { name: "Save name" }));

    expect(await screen.findByText("Name saved.")).toBeInTheDocument();
    expect(sentBody).toEqual({ displayName: "Asha K" });
    expect(screen.getByText("Asha K")).toBeInTheDocument();
  });

  it("changes the password and says other devices were logged out", async () => {
    let sentBody: unknown;
    server.use(
      http.post(apiUrl("/v1/me/password"), async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(TEST_USER);
      }),
    );
    const user = await openRow("Change password");
    const form = screen.getByRole("form", { name: "Change password" });

    await user.type(
      within(form).getByLabelText("Current password", { exact: true }),
      CURRENT_PASSWORD,
    );
    await user.type(within(form).getByLabelText("New password", { exact: true }), NEW_PASSWORD);
    await user.click(within(form).getByRole("button", { name: "Change password" }));

    expect(
      await screen.findByText("Password changed. Other devices were logged out."),
    ).toBeInTheDocument();
    expect(sentBody).toEqual({ currentPassword: CURRENT_PASSWORD, newPassword: NEW_PASSWORD });
  });

  it("marks a wrong current password and keeps the form open", async () => {
    server.use(http.post(apiUrl("/v1/me/password"), () => wrongPassword("currentPassword")));
    const user = await openRow("Change password");
    const form = screen.getByRole("form", { name: "Change password" });

    await user.type(within(form).getByLabelText("Current password", { exact: true }), "wrong-one");
    await user.type(within(form).getByLabelText("New password", { exact: true }), NEW_PASSWORD);
    await user.click(within(form).getByRole("button", { name: "Change password" }));

    expect(await within(form).findByText("That password is incorrect.")).toBeInTheDocument();
    expect(within(form).getByLabelText("Current password", { exact: true })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("changes the email in two steps: password, then the code sent to the new address", async () => {
    const newEmail = "asha.new@example.com";
    server.use(
      http.post(apiUrl("/v1/me/email"), () =>
        HttpResponse.json({ email: newEmail }, { status: 202 }),
      ),
      http.post(apiUrl("/v1/me/email/verify"), async ({ request }) => {
        expect(await request.json()).toEqual({ newEmail, code: "042917" });
        return HttpResponse.json({ ...TEST_USER, email: newEmail });
      }),
    );
    const user = await openRow("Change email");
    const form = screen.getByRole("form", { name: "Change email" });

    await user.type(within(form).getByLabelText("New email"), newEmail);
    await user.type(
      within(form).getByLabelText("Current password", { exact: true }),
      CURRENT_PASSWORD,
    );
    await user.click(within(form).getByRole("button", { name: "Send code" }));
    const confirm = await screen.findByRole("form", { name: "Confirm new email" });
    expect(confirm).toHaveTextContent(newEmail);
    await typeCode(user, "042917");
    await user.click(within(confirm).getByRole("button", { name: "Confirm email" }));

    expect(await screen.findByText(`Email changed to ${newEmail}.`)).toBeInTheDocument();
  });

  it("says when another account already uses the new email", async () => {
    server.use(
      http.post(apiUrl("/v1/me/email"), () =>
        HttpResponse.json(problem(409, "Conflict"), { status: 409, headers: PROBLEM_HEADERS }),
      ),
    );
    const user = await openRow("Change email");
    const form = screen.getByRole("form", { name: "Change email" });

    await user.type(within(form).getByLabelText("New email"), "taken@example.com");
    await user.type(
      within(form).getByLabelText("Current password", { exact: true }),
      CURRENT_PASSWORD,
    );
    await user.click(within(form).getByRole("button", { name: "Send code" }));

    expect(
      await within(form).findByText("Another account already uses this email."),
    ).toBeInTheDocument();
  });

  it("logs out, removes the data saved on this device and goes to the login page", async () => {
    server.use(http.post(apiUrl("/v1/auth/logout"), () => new HttpResponse(null, { status: 204 })));
    renderWithProviders(<AccountSettings />);
    await saveDataOnDevice();

    await userEvent.setup().click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/login");
    });
    expect(await savedDataOnDevice()).toBeUndefined();
  });

  it("still removes the saved data and goes to the login page when the logout call fails", async () => {
    server.use(http.post(apiUrl("/v1/auth/logout"), () => HttpResponse.error()));
    renderWithProviders(<AccountSettings />);
    await saveDataOnDevice();

    await userEvent.setup().click(await screen.findByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/login");
    });
    expect(await savedDataOnDevice()).toBeUndefined();
  });
});
