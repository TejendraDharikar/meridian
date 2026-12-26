import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ProjectsScreen } from "@/features/projects/components/projects-screen";
import { apiUrl } from "@tests/support/api-url";
import { useFakeProjectApi } from "@tests/support/fake-project-api";
import { problem, PROBLEM_HEADERS } from "@tests/support/fixtures";
import { server } from "@tests/support/msw-server";
import { makeProject } from "@tests/support/project-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

/**
 * Rendering 100+ sortable cards twice (once per page) in jsdom can take over a second when the
 * machine is busy, which is longer than findBy's default wait.
 */
const LARGE_BOARD_TIMEOUT_MS = 5000;

const BOARD = [
  makeProject({
    title: "Write README",
    status: "PENDING",
    position: 1,
    description: "Setup and runbook",
  }),
  makeProject({ title: "Design logo", status: "PENDING", position: 0 }),
  makeProject({ title: "Build API", status: "ONGOING", position: 0 }),
  makeProject({ title: "Pick a name", status: "DONE", position: 0 }),
];

function column(name: string) {
  return screen.getByRole("region", { name });
}

function cardTitles(name: string) {
  return within(column(name))
    .queryAllByRole("heading", { level: 3 })
    .map((heading) => heading.textContent);
}

function serverError() {
  return HttpResponse.json(problem(500, "Internal Server Error"), {
    status: 500,
    headers: PROBLEM_HEADERS,
  });
}

describe("ProjectsScreen", () => {
  it("shows each column in position order with counts and the overview", async () => {
    useFakeProjectApi({ projects: BOARD });

    renderWithProviders(<ProjectsScreen />);

    expect(await screen.findByText("1 of 4 done · 25%")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Projects by status: Pending 50%, Ongoing 25%, Done 25%" }),
    ).toBeInTheDocument();
    expect(cardTitles("Pending")).toEqual(["Design logo", "Write README"]);
    expect(cardTitles("Ongoing")).toEqual(["Build API"]);
    expect(cardTitles("Done")).toEqual(["Pick a name"]);
    expect(within(column("Pending")).getByLabelText("2 projects")).toBeInTheDocument();
    expect(screen.getByText("Setup and runbook")).toBeInTheDocument();
  });

  it("loads every page so the whole board is there", async () => {
    useFakeProjectApi({
      projects: Array.from({ length: 105 }, (_, index) =>
        makeProject({ title: `Card ${String(index)}`, status: "PENDING", position: index }),
      ),
    });

    renderWithProviders(<ProjectsScreen />);

    expect(
      await screen.findByText("Card 104", {}, { timeout: LARGE_BOARD_TIMEOUT_MS }),
    ).toBeInTheDocument();
    expect(within(column("Pending")).getByLabelText("105 projects")).toBeInTheDocument();
  });

  it("moves a card on to the next column without waiting for the server", async () => {
    const { requests } = useFakeProjectApi({ projects: BOARD });
    server.use(
      // Never answers, so only the change made at once can be on the screen.
      http.post(apiUrl("/v1/projects/:projectId/move"), () => delay("infinite")),
    );
    renderWithProviders(<ProjectsScreen />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Move Design logo to Ongoing" }));

    await waitFor(() => {
      expect(cardTitles("Ongoing")).toEqual(["Build API", "Design logo"]);
    });
    expect(cardTitles("Pending")).toEqual(["Write README"]);
    expect(requests).toEqual([]);
  });

  it("sends the card's new column and position", async () => {
    const { requests } = useFakeProjectApi({ projects: BOARD });
    renderWithProviders(<ProjectsScreen />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Move Build API to Done" }));

    await waitFor(() => {
      expect(requests).toEqual([
        {
          method: "POST",
          path: `/v1/projects/${BOARD[2]?.id ?? ""}/move`,
          body: { status: "DONE", position: 1 },
        },
      ]);
    });
    expect(screen.getByRole("button", { name: "Move Build API to Pending" })).toBeInTheDocument();
  });

  it("puts the card back and says so when a move fails", async () => {
    useFakeProjectApi({ projects: BOARD });
    server.use(http.post(apiUrl("/v1/projects/:projectId/move"), serverError));
    renderWithProviders(<ProjectsScreen />);

    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Move Design logo to Ongoing" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("could not move that project");
    await waitFor(() => {
      expect(cardTitles("Pending")).toEqual(["Design logo", "Write README"]);
    });
    expect(cardTitles("Ongoing")).toEqual(["Build API"]);
  });

  it("adds projects from the single New project form, to Pending unless another column is chosen", async () => {
    const { requests } = useFakeProjectApi({ projects: BOARD });
    renderWithProviders(<ProjectsScreen />);
    const user = userEvent.setup();

    // There is one add control, above the board, and none inside the columns.
    await user.click(await screen.findByRole("button", { name: "New project" }));
    expect(within(column("Pending")).queryByRole("textbox")).not.toBeInTheDocument();
    let form = screen.getByRole("form", { name: "Add a project" });
    expect(within(form).getByLabelText("Column")).toHaveValue("PENDING");
    await user.type(within(form).getByLabelText("Title"), "Buy domain");
    await user.click(within(form).getByRole("button", { name: "Add project" }));
    expect(await within(column("Pending")).findByText("Buy domain")).toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Add a project" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "New project" }));
    form = screen.getByRole("form", { name: "Add a project" });
    await user.type(within(form).getByLabelText("Title"), "Write tests");
    await user.selectOptions(within(form).getByLabelText("Column"), "Ongoing");
    await user.type(within(form).getByLabelText("Notes (optional)"), " Cover the board ");
    await user.click(within(form).getByRole("button", { name: "Add project" }));

    expect(await within(column("Ongoing")).findByText("Write tests")).toBeInTheDocument();
    expect(requests).toEqual([
      { method: "POST", path: "/v1/projects", body: { title: "Buy domain", status: "PENDING" } },
      {
        method: "POST",
        path: "/v1/projects",
        body: { title: "Write tests", status: "ONGOING", description: "Cover the board" },
      },
    ]);
  });

  it("refuses a blank title and can be cancelled", async () => {
    const { requests } = useFakeProjectApi({ projects: BOARD });
    renderWithProviders(<ProjectsScreen />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "New project" }));
    await user.click(screen.getByRole("button", { name: "Add project" }));
    expect(await screen.findByText("Enter a title")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("form", { name: "Add a project" })).not.toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("edits a card in place and deletes another after confirming", async () => {
    const { requests } = useFakeProjectApi({ projects: BOARD });
    renderWithProviders(<ProjectsScreen />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Edit Write README" }));
    const form = screen.getByRole("form", { name: "Edit Write README" });
    await user.clear(within(form).getByLabelText("Notes (optional)"));
    await user.click(within(form).getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("heading", { name: "Write README" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete Pick a name" }));
    await user.click(screen.getByRole("button", { name: "Delete" }));
    // The card slides out first, then the delete is sent.
    expect(await within(column("Done")).findByText("Drop projects here")).toBeInTheDocument();
    expect(cardTitles("Done")).toEqual([]);
    expect(requests.map((request) => request.method)).toEqual(["PATCH", "DELETE"]);
    expect(requests[0]?.body).toEqual({ title: "Write README", description: null });
  });

  it("shows an empty board and an error with a retry", async () => {
    useFakeProjectApi({});
    server.use(http.get(apiUrl("/v1/projects"), serverError, { once: true }));
    renderWithProviders(<ProjectsScreen />);

    expect(await screen.findByText(/could not load your projects/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Your board is empty")).toBeInTheDocument();
    expect(screen.getAllByText("Drop projects here")).toHaveLength(3);
  });

  it("gives every card a keyboard-operable drag handle with instructions", async () => {
    useFakeProjectApi({ projects: BOARD });
    renderWithProviders(<ProjectsScreen />);

    const handle = await screen.findByRole("button", { name: "Drag Design logo" });

    expect(handle).toHaveAttribute("aria-roledescription", "sortable");
    expect(handle).toHaveAccessibleDescription(/press Space to pick it up/);
  });
});
