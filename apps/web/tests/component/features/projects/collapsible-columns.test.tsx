import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectsScreen } from "@/features/projects/components/projects-screen";
import {
  DONE_COLLAPSE_THRESHOLD,
  readCollapseChoices,
} from "@/features/projects/collapsed-columns";
import { useFakeProjectApi } from "@tests/support/fake-project-api";
import { makeProject } from "@tests/support/project-fixtures";
import { renderWithProviders } from "@tests/support/render-with-providers";

// jsdom has no matchMedia, so the board renders in its phone layout: stacked, collapsible columns.

afterEach(() => {
  window.localStorage.clear();
});

function doneCards(count: number) {
  return Array.from({ length: count }, (_, index) =>
    makeProject({ title: `Finished ${String(index + 1)}`, status: "DONE", position: index }),
  );
}

function columnToggle(name: string) {
  return screen.getByRole("button", { name: new RegExp(`^${name}`) });
}

describe("collapsible columns on phones", () => {
  it("opens every column when Done is short", async () => {
    useFakeProjectApi({
      projects: [makeProject({ title: "Design logo" }), ...doneCards(DONE_COLLAPSE_THRESHOLD)],
    });

    renderWithProviders(<ProjectsScreen />);

    expect(await screen.findByText("Design logo")).toBeInTheDocument();
    for (const name of ["Pending", "Ongoing", "Done"]) {
      expect(columnToggle(name)).toHaveAttribute("aria-expanded", "true");
    }
  });

  it("starts with a long Done column collapsed, showing only its count", async () => {
    useFakeProjectApi({ projects: doneCards(DONE_COLLAPSE_THRESHOLD + 1) });

    renderWithProviders(<ProjectsScreen />);

    const done = await screen.findByRole("region", { name: "Done" });
    expect(columnToggle("Done")).toHaveAttribute("aria-expanded", "false");
    expect(within(done).getByLabelText("4 projects")).toBeInTheDocument();
    expect(within(done).queryByText("Finished 1")).not.toBeInTheDocument();
    expect(within(done).queryByRole("form")).not.toBeInTheDocument();
  });

  it("toggles a column from its header and remembers the choice on this device", async () => {
    useFakeProjectApi({ projects: [makeProject({ title: "Design logo" }), ...doneCards(5)] });
    const { unmount } = renderWithProviders(<ProjectsScreen />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: /^Done/ }));
    expect(columnToggle("Done")).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Finished 5")).toBeInTheDocument();
    await user.click(columnToggle("Pending"));
    expect(screen.queryByText("Design logo")).not.toBeInTheDocument();
    expect(readCollapseChoices()).toEqual({ DONE: false, PENDING: true });

    unmount();
    renderWithProviders(<ProjectsScreen />);
    expect(await screen.findByText("Finished 5")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Pending/ })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("ignores saved choices it cannot read", async () => {
    window.localStorage.setItem("meridian.projects.collapsedColumns", "{not json");
    useFakeProjectApi({ projects: [makeProject({ title: "Design logo" })] });

    renderWithProviders(<ProjectsScreen />);

    expect(await screen.findByText("Design logo")).toBeInTheDocument();
    expect(readCollapseChoices()).toEqual({});
  });
});
