import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ActivityForm } from "@/features/activities/components/activity-form";
import { EXERCISE, makeActivity, TEST_DAY } from "@tests/support/activity-fixtures";
import { apiUrl } from "@tests/support/api-url";
import { ANY_CLIENT_ID } from "@tests/support/client-id";
import { useFakeActivityApi } from "@tests/support/fake-activity-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { renderWithProviders } from "@tests/support/render-with-providers";

async function chooseCategory(name: string) {
  const select = screen.getByLabelText("Category");
  await within(select).findByRole("option", { name });
  await userEvent.setup().selectOptions(select, name);
}

describe("ActivityForm (add)", () => {
  it("shows field errors and sends nothing for a blank title or bad minutes", async () => {
    const { requests } = useFakeActivityApi({});
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.clear(screen.getByLabelText("Minutes"));
    await user.type(screen.getByLabelText("Minutes"), "2000");
    await user.click(screen.getByRole("button", { name: "Add activity" }));

    expect(await screen.findByText("Enter a title")).toBeInTheDocument();
    expect(screen.getByText("A day has at most 1440 minutes")).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("adds an activity with a category for the chosen day and clears the form", async () => {
    const { requests } = useFakeActivityApi({ categories: [EXERCISE] });
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Title"), "  Evening walk ");
    await user.clear(screen.getByLabelText("Minutes"));
    await user.type(screen.getByLabelText("Minutes"), "45");
    await chooseCategory("Exercise");
    await user.click(screen.getByRole("button", { name: "Add activity" }));

    await waitFor(() => {
      expect(requests).toEqual([
        {
          method: "POST",
          path: "/v1/activities",
          body: {
            id: ANY_CLIENT_ID,
            date: TEST_DAY,
            title: "Evening walk",
            minutes: 45,
            categoryId: EXERCISE.id,
          },
        },
      ]);
    });
    await waitFor(() => {
      expect(screen.getByLabelText("Title")).toHaveValue("");
    });
  });

  it("leaves out the category when none is chosen", async () => {
    const { requests } = useFakeActivityApi({});
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Title"), "Read");
    await user.click(screen.getByRole("button", { name: "Add activity" }));

    await waitFor(() => {
      expect(requests[0]?.body).toEqual({
        id: ANY_CLIENT_ID,
        date: TEST_DAY,
        title: "Read",
        minutes: 30,
      });
    });
  });

  it("shows the API's field error next to the field", async () => {
    useFakeActivityApi({ categories: [EXERCISE] });
    server.use(
      http.post(apiUrl("/v1/activities"), () =>
        HttpResponse.json(
          problem(400, "Bad Request", {
            errors: [
              { path: "/body/categoryId", message: "Choose one of your activity categories" },
            ],
          }),
          { status: 400, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Title"), "Run");
    await chooseCategory("Exercise");
    await user.click(screen.getByRole("button", { name: "Add activity" }));

    expect(await screen.findByText("Choose one of your activity categories")).toBeInTheDocument();
    expect(screen.getByLabelText("Category")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Title")).toHaveValue("Run");
  });

  it("shows a form-level error when the save fails for another reason", async () => {
    useFakeActivityApi({});
    server.use(
      http.post(apiUrl("/v1/activities"), () =>
        HttpResponse.json(problem(500, "Internal Server Error"), {
          status: 500,
          headers: PROBLEM_HEADERS,
        }),
      ),
    );
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText("Title"), "Run");
    await user.click(screen.getByRole("button", { name: "Add activity" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save");
  });

  it("creates a category inline and selects it", async () => {
    const { requests } = useFakeActivityApi({});
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("New category name"), "Music{Enter}");

    await waitFor(() => {
      expect(screen.getByLabelText("Category")).toHaveDisplayValue("Music");
    });
    expect(requests).toEqual([
      { method: "POST", path: "/v1/categories", body: { kind: "ACTIVITY", name: "Music" } },
    ]);
    expect(screen.queryByLabelText("New category name")).not.toBeInTheDocument();
  });

  it("shows why a new category was refused", async () => {
    useFakeActivityApi({});
    server.use(
      http.post(apiUrl("/v1/categories"), () =>
        HttpResponse.json(
          problem(409, "Conflict", { detail: "You already have a category with this name" }),
          { status: 409, headers: PROBLEM_HEADERS },
        ),
      ),
    );
    renderWithProviders(<ActivityForm date={TEST_DAY} />);
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("New category name"), "Exercise");
    await user.click(screen.getByRole("button", { name: "Add category" }));

    expect(
      await screen.findByText("You already have a category with this name"),
    ).toBeInTheDocument();
  });
});

describe("ActivityForm (edit)", () => {
  it("saves changes and removes the category with null", async () => {
    const run = makeActivity({ title: "Run", categoryId: EXERCISE.id });
    const { requests } = useFakeActivityApi({ activities: [run], categories: [EXERCISE] });
    let closed = false;
    renderWithProviders(
      <ActivityForm
        date={TEST_DAY}
        activity={run}
        onClose={() => {
          closed = true;
        }}
      />,
    );
    const user = userEvent.setup();

    await chooseCategory("Exercise");
    await user.selectOptions(screen.getByLabelText("Category"), "No category");
    await user.clear(screen.getByLabelText("Title"));
    await user.type(screen.getByLabelText("Title"), "Long run");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(closed).toBe(true);
    });
    expect(requests).toEqual([
      {
        method: "PATCH",
        path: `/v1/activities/${run.id}`,
        body: { title: "Long run", minutes: 30, categoryId: null },
      },
    ]);
  });
});
