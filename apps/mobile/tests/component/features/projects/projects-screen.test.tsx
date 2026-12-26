import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { ProjectsScreen } from "@/features/projects/projects-screen";
import { answerAlerts } from "@tests/support/alerts";
import { problem } from "@tests/support/api-data";
import type { SentRequest } from "@tests/support/fake-fetch";
import { createFakeProjects } from "@tests/support/fake-projects";
import { makeProject } from "@tests/support/project-fixtures";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const SHED = makeProject({ title: "Shed", position: 0 });
const BLOG = makeProject({ title: "Blog", position: 1 });
const APP = makeProject({ title: "App", status: "ONGOING" });

const button = (name: string | RegExp) => screen.getByRole("button", { name });

async function renderProjects(
  projects = [SHED, BLOG, APP],
  override?: (request: SentRequest) => Response | undefined,
) {
  const fake = createFakeProjects(projects, override);
  const app = await renderScreen(<ProjectsScreen />, {
    session: makeSession(),
    answer: fake.answer,
  });
  return { ...app, fake, user: userEvent.setup() };
}

const failOn = (method: string) => (request: SentRequest) =>
  request.method === method ? problem(500, "Server error", "Something broke.") : undefined;

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Projects: sections", () => {
  it("shows each section with its count, and closes one", async () => {
    const { user } = await renderProjects();
    expect(await screen.findByRole("button", { name: "Pending, 2" })).toBeExpanded();
    expect(button("Ongoing, 1")).toBeOnTheScreen();
    expect(screen.getByLabelText("Projects by status: 3 projects")).toBeOnTheScreen();
    expect(screen.getByLabelText("Pending, 2 projects, 67%")).toBeOnTheScreen();
    expect(screen.getByText("Nothing here yet.")).toBeOnTheScreen();

    await user.press(button("Pending, 2"));

    expect(button("Pending, 2")).toBeCollapsed();
    expect(screen.queryByText("Shed")).not.toBeOnTheScreen();
  });

  it("starts a long Done section closed", async () => {
    const done = [0, 1, 2, 3].map((position) =>
      makeProject({ title: `Old ${String(position)}`, status: "DONE", position }),
    );
    const { user } = await renderProjects(done);
    expect(await screen.findByRole("button", { name: "Done, 4" })).toBeCollapsed();
    await user.press(button("Done, 4"));

    expect(screen.getByText("Old 3")).toBeOnTheScreen();
  });

  it("says when loading failed", async () => {
    await renderProjects([], failOn("GET"));

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
  });
});

describe("Projects: moving", () => {
  it("moves within a section, and not past its ends", async () => {
    const { user, fake } = await renderProjects();
    expect(await screen.findByRole("button", { name: "Move Shed up" })).toBeDisabled();
    expect(button("Move Blog down")).toBeDisabled();
    await user.press(button("Move Shed down"));

    await waitFor(() => {
      expect(fake.titles("PENDING")).toEqual(["Blog", "Shed"]);
    });
    expect(button("Move Blog up")).toBeDisabled();
  });

  it("moves to the end of another section", async () => {
    answerAlerts("Ongoing");
    const { user, fake } = await renderProjects();
    await user.press(await screen.findByRole("button", { name: "Move Shed to another section" }));

    expect(await screen.findByRole("button", { name: "Ongoing, 2" })).toBeOnTheScreen();
    await waitFor(() => {
      expect(fake.titles("ONGOING")).toEqual(["App", "Shed"]);
    });
  });

  it("sends quick moves in order", async () => {
    const third = makeProject({ title: "Garden", position: 2 });
    const { user, fake } = await renderProjects([SHED, BLOG, third]);
    await user.press(await screen.findByRole("button", { name: "Move Shed down" }));
    await user.press(button("Move Shed down"));

    await waitFor(() => {
      expect(fake.titles("PENDING")).toEqual(["Blog", "Garden", "Shed"]);
    });
    expect(button("Move Shed down")).toBeDisabled();
  });

  it("goes back and says so when the move fails", async () => {
    answerAlerts("Done");
    const { user } = await renderProjects(undefined, failOn("POST"));
    await user.press(await screen.findByRole("button", { name: "Move Shed to another section" }));

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(button("Pending, 2")).toBeOnTheScreen();
    expect(button("Done, 0")).toBeOnTheScreen();
  });
});

describe("Projects: adding and changing", () => {
  it("adds a project to the chosen section", async () => {
    const { user, fake } = await renderProjects([]);
    await user.press(await screen.findByRole("button", { name: "New project" }));
    await user.type(screen.getByLabelText("Title"), "Bookshelf");
    await user.press(screen.getByRole("radio", { name: "Ongoing" }));
    await user.press(button("Save project"));

    expect(await screen.findByRole("button", { name: "Ongoing, 1" })).toBeOnTheScreen();
    expect(fake.titles("ONGOING")).toEqual(["Bookshelf"]);
  });

  it("asks for a title, and keeps the text when saving fails", async () => {
    const { user, fake } = await renderProjects([], failOn("POST"));
    await user.press(await screen.findByRole("button", { name: "New project" }));
    await user.press(button("Save project"));
    expect(screen.getByText(/enter a title/i)).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Title"), "Bookshelf");
    await user.press(button("Save project"));

    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    expect(screen.getByLabelText("Title")).toHaveDisplayValue("Bookshelf");
    expect(fake.titles("PENDING")).toEqual([]);
  });

  it("edits a project", async () => {
    const { user, fake } = await renderProjects([SHED]);
    await user.press(await screen.findByRole("button", { name: "Edit Shed" }));
    await user.type(screen.getByLabelText("Description (optional)"), "With a window");
    await user.press(button("Save project"));

    expect(await screen.findByText("With a window")).toBeOnTheScreen();
    expect(fake.titles("PENDING")).toEqual(["Shed"]);
  });

  it("deletes only after a yes, and says when it fails", async () => {
    let isBroken = true;
    const { user, fake } = await renderProjects([SHED], (request) =>
      isBroken ? failOn("DELETE")(request) : undefined,
    );
    answerAlerts("Cancel", "Delete", "Delete");
    await user.press(await screen.findByRole("button", { name: "Delete Shed" }));
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
    await user.press(button("Delete Shed"));
    expect(await screen.findByRole("alert")).toBeOnTheScreen();
    isBroken = false;
    await user.press(button("Delete Shed"));

    expect(await screen.findByRole("button", { name: "Pending, 0" })).toBeOnTheScreen();
    expect(fake.titles("PENDING")).toEqual([]);
  });
});
