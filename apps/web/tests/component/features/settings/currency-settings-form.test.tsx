import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CurrencySettingsForm } from "@/features/settings/components/currency-settings-form";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

describe("CurrencySettingsForm", () => {
  it("shows the current currency and saves a new one", async () => {
    const { requests } = useFakeMoneyApi({});
    const { queryClient } = renderWithProviders(<CurrencySettingsForm />);
    const user = userEvent.setup();

    const select = await screen.findByLabelText("Currency");
    expect(select).toHaveValue("NPR");
    expect(screen.getByRole("button", { name: "Save currency" })).toBeDisabled();
    await user.selectOptions(select, "USD");
    await user.click(screen.getByRole("button", { name: "Save currency" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved");
    expect(requests).toEqual([{ method: "PATCH", path: "/v1/me", body: { currency: "USD" } }]);
    await waitFor(() => {
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.state.data),
      ).toContainEqual(expect.objectContaining({ currency: "USD" }));
    });
  });

  it("labels currencies with their names", async () => {
    useFakeMoneyApi({});
    renderWithProviders(<CurrencySettingsForm />);

    expect(await screen.findByRole("option", { name: "NPR · Nepalese Rupee" })).toBeInTheDocument();
  });

  it("shows the API's message when saving fails", async () => {
    useFakeMoneyApi({});
    server.use(
      http.patch(apiUrl("/v1/me"), () =>
        HttpResponse.json(problem(400, "Bad Request", { detail: "Invalid profile settings" }), {
          status: 400,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderWithProviders(<CurrencySettingsForm />);
    const user = userEvent.setup();

    await user.selectOptions(await screen.findByLabelText("Currency"), "USD");
    await user.click(screen.getByRole("button", { name: "Save currency" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid profile settings");
  });
});
