import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import { TransactionForm } from "@/features/money/components/transaction-form";
import { apiUrl } from "@tests/support/api-url";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, makeTransaction, SALARY } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const DATE = "2026-11-15";

function renderAddForm(currency = "NPR") {
  return renderWithProviders(<TransactionForm currency={currency} defaultDate={DATE} />);
}

async function chooseOption(label: string, name: string) {
  const select = screen.getByLabelText(label);
  await within(select).findByRole("option", { name });
  await userEvent.setup().selectOptions(select, name);
}

describe("TransactionForm (add)", () => {
  it("refuses a missing amount or too many decimals and sends nothing", async () => {
    const { requests } = useFakeMoneyApi({});
    renderAddForm();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Add transaction" }));
    expect(
      await screen.findByText("Enter an amount above 0 with up to 2 decimals"),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText("Amount (NPR)"), "10.555");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    expect(screen.getByLabelText("Amount (NPR)")).toHaveAttribute("aria-invalid", "true");
    expect(requests).toEqual([]);
  });

  it("uses the currency's decimal places", async () => {
    useFakeMoneyApi({ currency: "JPY" });
    renderAddForm("JPY");
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Amount (JPY)"), "1.5");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    expect(await screen.findByText("Enter a whole amount above 0")).toBeInTheDocument();
  });

  it("sends an expense in minor units with its category and note", async () => {
    const { requests } = useFakeMoneyApi({ categories: [FOOD, SALARY] });
    renderAddForm();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Amount (NPR)"), "1,250.50");
    await chooseOption("Category", "Food");
    await user.type(screen.getByLabelText("Note (optional)"), " Lunch ");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    await waitFor(() => {
      expect(requests).toEqual([
        {
          method: "POST",
          path: "/v1/transactions",
          body: {
            id: ANY_CLIENT_ID,
            type: "EXPENSE",
            amountMinor: 125_050,
            currency: "NPR",
            date: DATE,
            categoryId: FOOD.id,
            note: "Lunch",
          },
        },
      ]);
    });
    await waitFor(() => {
      expect(screen.getByLabelText("Amount (NPR)")).toHaveValue("");
    });
  });

  it("switches categories with the type and clears the old choice", async () => {
    const { requests } = useFakeMoneyApi({ categories: [FOOD, SALARY] });
    renderAddForm();
    const user = userEvent.setup();

    await chooseOption("Category", "Food");
    await user.click(screen.getByRole("radio", { name: "Income" }));
    const select = screen.getByLabelText("Category");
    await within(select).findByRole("option", { name: "Salary" });

    expect(select).toHaveDisplayValue("No category");
    expect(within(select).queryByRole("option", { name: "Food" })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Amount (NPR)"), "500");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));
    await waitFor(() => {
      expect(requests[0]?.body).toEqual({
        id: ANY_CLIENT_ID,
        type: "INCOME",
        amountMinor: 50_000,
        currency: "NPR",
        date: DATE,
      });
    });
  });

  it("shows the API's amount error on the Amount field", async () => {
    useFakeMoneyApi({});
    server.use(
      http.post(apiUrl("/v1/transactions"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [{ path: "/body/amountMinor", message: "must be <= 9007199254740991" }],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderAddForm();
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Amount (NPR)"), "5");
    await user.click(screen.getByRole("button", { name: "Add transaction" }));

    expect(await screen.findByText("must be <= 9007199254740991")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("adds an income category inline when the type is income", async () => {
    const { requests } = useFakeMoneyApi({});
    renderAddForm();
    const user = userEvent.setup();

    await user.click(screen.getByRole("radio", { name: "Income" }));
    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("New category name"), "Bonus{Enter}");

    await waitFor(() => {
      expect(screen.getByLabelText("Category")).toHaveDisplayValue("Bonus");
    });
    expect(requests).toEqual([
      { method: "POST", path: "/v1/categories", body: { kind: "INCOME", name: "Bonus" } },
    ]);
  });
});

describe("TransactionForm (edit)", () => {
  it("shows the stored amount and saves changes, clearing category and note with null", async () => {
    const lunch = makeTransaction({ amountMinor: 125_050, categoryId: FOOD.id, note: "Lunch" });
    const { requests } = useFakeMoneyApi({ transactions: [lunch], categories: [FOOD] });
    const onClose = vi.fn();
    renderWithProviders(
      <TransactionForm currency="USD" defaultDate={DATE} transaction={lunch} onClose={onClose} />,
    );
    const user = userEvent.setup();

    // The transaction's own currency wins over the account currency.
    expect(screen.getByLabelText("Amount (NPR)")).toHaveValue("1250.50");
    await chooseOption("Category", "Food");
    await user.selectOptions(screen.getByLabelText("Category"), "No category");
    await user.clear(screen.getByLabelText("Note (optional)"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(onClose).toHaveBeenCalled();
    });
    expect(requests).toEqual([
      {
        method: "PATCH",
        path: `/v1/transactions/${lunch.id}`,
        body: {
          type: "EXPENSE",
          amountMinor: 125_050,
          date: lunch.date,
          categoryId: null,
          note: null,
        },
      },
    ]);
  });
});
