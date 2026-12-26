import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { TransactionItem } from "@/features/money/components/transaction-item";
import { apiUrl } from "@tests/support/api-url";
import { useFakeMoneyApi } from "@tests/support/fake-money-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, makeTransaction, SALARY } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const ROW_NAME = "Food expense on Sun 15 Nov";

function renderItem(
  transaction = makeTransaction({ categoryId: FOOD.id, note: "Lunch" }),
  category = FOOD,
) {
  renderWithProviders(
    <ul>
      <TransactionItem transaction={transaction} category={category} />
    </ul>,
  );
  return transaction;
}

describe("TransactionItem", () => {
  it("shows money out with a minus and money in with a plus", () => {
    useFakeMoneyApi({});
    renderItem();
    renderItem(
      makeTransaction({ type: "INCOME", amountMinor: 1_000, categoryId: SALARY.id }),
      SALARY,
    );

    expect(screen.getByText("−NPR 500.00")).toBeInTheDocument();
    expect(screen.getByText("+NPR 10.00")).toBeInTheDocument();
    expect(screen.getByText("Lunch")).toBeInTheDocument();
  });

  it("deletes after confirmation and can keep it instead", async () => {
    const { requests } = useFakeMoneyApi({});
    const transaction = renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: `Delete ${ROW_NAME}` }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(requests).toEqual([]);
    await user.click(screen.getByRole("button", { name: `Delete ${ROW_NAME}` }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(requests).toEqual([
        { method: "DELETE", path: `/v1/transactions/${transaction.id}`, body: undefined },
      ]);
    });
  });

  it("shows an error when the delete fails", async () => {
    useFakeMoneyApi({});
    server.use(
      http.delete(apiUrl("/v1/transactions/:transactionId"), () =>
        HttpResponse.json(problem(403, "Forbidden", { detail: "This transaction is locked" }), {
          status: 403,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: `Delete ${ROW_NAME}` }));
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This transaction is locked");
  });

  it("switches to an edit form and back", async () => {
    useFakeMoneyApi({ categories: [FOOD] });
    renderItem();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: `Edit ${ROW_NAME}` }));
    expect(screen.getByRole("form", { name: "Edit transaction" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Lunch")).toBeInTheDocument();
  });
});
