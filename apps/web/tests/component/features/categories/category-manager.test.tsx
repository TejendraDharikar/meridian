import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { CategoryManager } from "@/features/categories/components/category-manager";
import type { Category } from "@/features/categories/types";
import { apiUrl } from "@tests/support/api-url";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { FOOD, RENT, SALARY } from "@tests/support/money-fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

const OLD_COLOUR: Category = { ...RENT, color: "#123456" };

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** Categories over in-memory state, so the list shows each change after it refetches. */
function useFakeCategoriesApi(initial: Category[]) {
  let categories = [...initial];
  const requests: RecordedRequest[] = [];
  server.use(
    http.get(apiUrl("/v1/categories"), ({ request }) => {
      const kind = new URL(request.url).searchParams.get("kind");
      const items = categories.filter((item) => item.kind === kind);
      return HttpResponse.json({ items, nextCursor: null });
    }),
    http.patch(apiUrl("/v1/categories/:categoryId"), async ({ request, params }) => {
      const body: unknown = await request.json();
      requests.push({ method: "PATCH", path: new URL(request.url).pathname, body });
      const existing = categories.find((item) => item.id === params.categoryId);
      if (!existing || !isObject(body)) return new HttpResponse(null, { status: 404 });
      const updated = { ...existing, ...body };
      categories = categories.map((item) => (item.id === existing.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/categories/:categoryId"), ({ request, params }) => {
      requests.push({ method: "DELETE", path: new URL(request.url).pathname, body: undefined });
      categories = categories.filter((item) => item.id !== params.categoryId);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return { requests };
}

function categoryList() {
  return screen.findByRole("list", { name: "Categories" });
}

describe("CategoryManager", () => {
  it("lists expense categories first and switches kinds", async () => {
    useFakeCategoriesApi([FOOD, RENT, SALARY]);
    renderWithProviders(<CategoryManager />);
    const user = userEvent.setup();

    expect(
      within(await categoryList())
        .getAllByRole("listitem")
        .map((row) => row.textContent),
    ).toEqual([expect.stringContaining("Food"), expect.stringContaining("Rent")]);

    await user.click(screen.getByRole("radio", { name: "Income" }));
    await waitFor(async () => {
      expect(within(await categoryList()).getByText("Salary")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("radio", { name: "Activity" }));
    expect(await screen.findByText("No activity categories yet.")).toBeInTheDocument();
  });

  it("renames and recolours a category", async () => {
    const api = useFakeCategoriesApi([FOOD]);
    renderWithProviders(<CategoryManager />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Edit Food" }));
    const form = screen.getByRole("form", { name: "Edit Food" });
    expect(within(form).getByRole("radio", { name: "Coral" })).toBeChecked();
    await user.clear(within(form).getByLabelText("Name"));
    await user.type(within(form).getByLabelText("Name"), "  Groceries ");
    await user.click(within(form).getByRole("radio", { name: "Purple" }));
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    expect(await within(await categoryList()).findByText("Groceries")).toBeInTheDocument();
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(api.requests).toEqual([
      {
        method: "PATCH",
        path: `/v1/categories/${FOOD.id}`,
        body: { name: "Groceries", color: "#9B5DE5" },
      },
    ]);
  });

  it("keeps a colour from outside the set as the current colour", async () => {
    useFakeCategoriesApi([OLD_COLOUR]);
    renderWithProviders(<CategoryManager />);

    await userEvent.setup().click(await screen.findByRole("button", { name: "Edit Rent" }));

    expect(screen.getByRole("radio", { name: "Current colour" })).toBeChecked();
  });

  it("asks for a name before saving", async () => {
    const api = useFakeCategoriesApi([FOOD]);
    renderWithProviders(<CategoryManager />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Edit Food" }));
    const form = screen.getByRole("form", { name: "Edit Food" });
    await user.clear(within(form).getByLabelText("Name"));
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    expect(await within(form).findByText("Enter a name")).toBeInTheDocument();
    expect(api.requests).toEqual([]);
  });

  it("shows a clash with another category's name on the name field", async () => {
    useFakeCategoriesApi([FOOD, RENT]);
    server.use(
      http.patch(apiUrl("/v1/categories/:categoryId"), () =>
        HttpResponse.json(problem(409, "Conflict"), { status: 409, headers: PROBLEM_HEADERS }),
      ),
    );
    renderWithProviders(<CategoryManager />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Edit Food" }));
    const form = screen.getByRole("form", { name: "Edit Food" });
    await user.clear(within(form).getByLabelText("Name"));
    await user.type(within(form).getByLabelText("Name"), "Rent");
    await user.click(within(form).getByRole("button", { name: "Save changes" }));

    expect(
      await within(form).findByText("You already have a category with this name"),
    ).toBeInTheDocument();
  });

  it("says what a delete does, then deletes after confirming", async () => {
    const api = useFakeCategoriesApi([FOOD, RENT]);
    renderWithProviders(<CategoryManager />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Delete Food" }));
    expect(
      screen.getByText(/Its expenses become Uncategorised, and its budget, if it has one/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));

    // The row slides away before the delete is sent.
    await waitFor(() => {
      expect(api.requests).toContainEqual({
        method: "DELETE",
        path: `/v1/categories/${FOOD.id}`,
        body: undefined,
      });
    });
    await waitFor(async () => {
      expect(within(await categoryList()).getAllByRole("listitem")).toHaveLength(1);
    });
    expect(api.requests).toContainEqual({
      method: "DELETE",
      path: `/v1/categories/${FOOD.id}`,
      body: undefined,
    });
  });

  it("offers a retry when categories cannot load", async () => {
    useFakeCategoriesApi([FOOD]);
    server.use(
      http.get(
        apiUrl("/v1/categories"),
        () =>
          HttpResponse.json(problem(500, "Internal Server Error"), {
            status: 500,
            headers: PROBLEM_HEADERS,
          }),
        { once: true },
      ),
    );
    renderWithProviders(<CategoryManager />);

    expect(await screen.findByText(/could not load your categories/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await within(await categoryList()).findByText("Food")).toBeInTheDocument();
  });
});
