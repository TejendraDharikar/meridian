import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TransactionForm } from "@/features/money/components/transaction-form";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { FOOD, SALARY } from "@tests/support/money-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

const TODAY = "2026-11-15";
const CATEGORIES = [FOOD, SALARY];
const amountField = () => screen.getByLabelText("Amount (NPR)");
const categoryField = () => screen.getByLabelText("Category");
const noteField = () => screen.getByLabelText("Note (optional)");

function renderForm() {
  renderWithProviders(<TransactionForm currency="NPR" defaultDate={TODAY} quickAddToday={TODAY} />);
}

async function quickAdd(line: string) {
  const user = userEvent.setup();
  // The categories have loaded, as they have when someone gets to typing.
  await screen.findByRole("option", { name: "Food" });
  await user.clear(screen.getByLabelText("Type it in one line"));
  await user.type(screen.getByLabelText("Type it in one line"), `${line}{Enter}`);
  return user;
}

describe("quick add", () => {
  it("fills in the form and saves only once the user adds it", async () => {
    const { requests } = useFakeMoneyApi({ categories: CATEGORIES });
    renderForm();

    const user = await quickAdd("spent 1,250.50 on food yesterday");

    expect(amountField()).toHaveValue("1250.50");
    expect(screen.getByLabelText("Date")).toHaveValue("2026-11-14");
    expect(categoryField()).toHaveDisplayValue("Food");
    expect(noteField()).toHaveValue("food");
    expect(screen.getByText("Filled in below. Check it before adding.")).toBeInTheDocument();
    expect(requests).toEqual([]);

    expect(screen.getByRole("button", { name: "Add transaction" })).toHaveFocus();
    await user.keyboard("{Enter}");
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
            date: "2026-11-14",
            categoryId: FOOD.id,
            note: "food",
          },
        },
      ]);
    });
  });

  it("knows income by its category, even when the line does not say so", async () => {
    useFakeMoneyApi({ categories: CATEGORIES });
    renderForm();

    await quickAdd("50000 salary");

    expect(screen.getByRole("radio", { name: "Income" })).toBeChecked();
    await waitFor(() => {
      expect(categoryField()).toHaveDisplayValue("Salary");
    });
  });

  it("leaves unclear parts empty, names them and goes to the first", async () => {
    useFakeMoneyApi({ categories: CATEGORIES });
    renderForm();

    await quickAdd("2 coffees 450");

    expect(amountField()).toHaveValue("");
    expect(amountField()).toHaveFocus();
    expect(noteField()).toHaveValue("2 coffees 450");
    expect(screen.getByText(/except the amount and category/)).toBeInTheDocument();

    await quickAdd("450 momo yesterday or friday");
    expect(screen.getByLabelText("Date")).toHaveValue("");
    expect(screen.getByLabelText("Date")).toHaveFocus();
  });

  it("starts over with each line, so nothing of the last one stays", async () => {
    useFakeMoneyApi({ categories: CATEGORIES });
    renderForm();

    await quickAdd("spent 450 on food yesterday");
    await quickAdd("300 bus");

    expect(amountField()).toHaveValue("300");
    expect(screen.getByLabelText("Date")).toHaveValue(TODAY);
    expect(categoryField()).toHaveDisplayValue("No category");
    expect(noteField()).toHaveValue("bus");
  });

  it("does nothing with an empty line", async () => {
    useFakeMoneyApi({ categories: CATEGORIES });
    renderForm();

    await quickAdd("   ");

    expect(screen.queryByText(/Filled in/)).not.toBeInTheDocument();
  });
});
