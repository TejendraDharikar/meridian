import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { DeleteAccount } from "@/features/settings/components/delete-account";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { routerMock } from "@tests/support/next-navigation-mock";
import { renderWithProviders } from "@tests/support/render-with-providers";
import { saveDataOnDevice, savedDataOnDevice } from "@tests/support/saved-data";

async function openForm() {
  const user = userEvent.setup();
  renderWithProviders(<DeleteAccount />);
  await user.click(screen.getByRole("button", { name: "Delete account" }));
  return { user, form: screen.getByRole("form", { name: "Delete account" }) };
}

describe("DeleteAccount", () => {
  it("lists what is deleted and asks for the password before deleting", async () => {
    let sentBody: unknown;
    server.use(
      http.delete(apiUrl("/v1/me"), async ({ request }) => {
        sentBody = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user, form } = await openForm();
    await saveDataOnDevice();
    expect(form).toHaveTextContent("every activity, transaction, plan, project and metric");
    expect(form).toHaveTextContent("up to 90 days");

    await user.click(within(form).getByRole("button", { name: "Delete my account" }));
    expect(within(form).getByText("Enter your password")).toBeInTheDocument();

    await user.type(within(form).getByLabelText("Your password", { exact: true }), "my-password");
    await user.click(within(form).getByRole("button", { name: "Delete my account" }));

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith("/login?deleted=1");
    });
    expect(sentBody).toEqual({ password: "my-password" });
    // Nothing of the deleted account stays on the device.
    expect(await savedDataOnDevice()).toBeUndefined();
  });

  it("keeps the account on a wrong password and says so", async () => {
    server.use(
      http.delete(apiUrl("/v1/me"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [{ path: "/body/password", message: "is incorrect" }],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    const { user, form } = await openForm();

    await user.type(within(form).getByLabelText("Your password", { exact: true }), "wrong");
    await user.click(within(form).getByRole("button", { name: "Delete my account" }));

    expect(await within(form).findByText("That password is incorrect.")).toBeInTheDocument();
    expect(routerMock.replace).not.toHaveBeenCalled();
  });

  it("can be called off", async () => {
    const { user, form } = await openForm();

    await user.click(within(form).getByRole("button", { name: "Keep my account" }));

    expect(screen.queryByRole("form", { name: "Delete account" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete account" })).toBeInTheDocument();
  });
});
