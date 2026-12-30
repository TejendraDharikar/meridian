import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { CategoryManager } from "@/features/categories/category-manager";
import { answerAlerts } from "@tests/support/alerts";
import { makeCategory } from "@tests/support/api-data";
import { createFakeCategories } from "@tests/support/fake-categories";
import { readFields, type SentRequest } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

const FOOD = makeCategory({ name: "Food", color: "#E76F51" });
const RENT = makeCategory({ name: "Rent", color: "#3D5A80" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });

const isWrite = ({ method }: SentRequest) => method !== "GET";
const failWrites = (request: SentRequest) =>
  isWrite(request) ? Promise.reject(new TypeError("Network request failed")) : undefined;

async function openManager(override?: Parameters<typeof createFakeCategories>[1]) {
  const fake = createFakeCategories([FOOD, RENT, SALARY], override);
  const app = await renderScreen(<CategoryManager />, {
    session: makeSession(),
    answer: fake.answer,
  });
  await screen.findByText("Food");
  return { ...app, fake, user: userEvent.setup() };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("CategoryManager", () => {
  it("shows one kind of category at a time", async () => {
    const { user } = await openManager();
    expect(screen.getByText("Rent")).toBeOnTheScreen();
    expect(screen.queryByText("Salary")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("radio", { name: "Income" }));
    expect(screen.getByText("Salary")).toBeOnTheScreen();
    expect(screen.queryByText("Food")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("radio", { name: "Activity" }));
    expect(screen.getByText("None yet.")).toBeOnTheScreen();
  });

  it("adds a category of the kind being looked at", async () => {
    const { user, sent } = await openManager();

    await user.press(screen.getByRole("radio", { name: "Income" }));
    await user.press(screen.getByRole("button", { name: "Add category" }));
    await user.type(screen.getByLabelText("Category name"), " Tuition ");
    await user.press(screen.getByRole("radio", { name: "Purple" }));
    await user.press(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("Tuition")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Category name")).not.toBeOnTheScreen();
    expect(readFields(sent.find(isWrite)?.body ?? "")).toEqual({
      kind: "INCOME",
      name: "Tuition",
      color: "#9B5DE5",
    });
  });

  it("asks for a name before sending", async () => {
    const { user, sent } = await openManager();

    await user.press(screen.getByRole("button", { name: "Add category" }));
    await user.press(screen.getByRole("button", { name: "Save category" }));

    expect(screen.getByText("Enter a name")).toBeOnTheScreen();
    expect(sent.some(isWrite)).toBe(false);
  });

  it("renames a category and keeps a colour from outside the set", async () => {
    const old = makeCategory({ name: "Travel", color: "#123456" });
    const fake = createFakeCategories([old]);
    await renderScreen(<CategoryManager />, { session: makeSession(), answer: fake.answer });
    const user = userEvent.setup();

    await user.press(await screen.findByRole("button", { name: "Edit Travel" }));
    expect(screen.getByRole("radio", { name: "Current colour" })).toBeChecked();
    await user.clear(screen.getByLabelText("New name for Travel"));
    await user.type(screen.getByLabelText("New name for Travel"), "Trips");
    await user.press(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("Trips")).toBeOnTheScreen();
    expect(fake.saved.get(old.id)).toMatchObject({ name: "Trips", color: "#123456" });
  });

  it("says when the name is already taken and keeps the form open", async () => {
    const { user } = await openManager();

    await user.press(screen.getByRole("button", { name: "Edit Rent" }));
    await user.clear(screen.getByLabelText("New name for Rent"));
    await user.type(screen.getByLabelText("New name for Rent"), "Food");
    await user.press(screen.getByRole("button", { name: "Save category" }));

    expect(await screen.findByText("You already have a category with this name")).toBeOnTheScreen();
    expect(screen.getByLabelText("New name for Rent")).toHaveDisplayValue("Food");
  });

  it("deletes after a confirm that says what happens to its expenses", async () => {
    const alert = answerAlerts("Delete");
    const { user, fake } = await openManager();

    await user.press(screen.getByRole("button", { name: "Delete Food" }));

    await waitFor(() => {
      expect(screen.queryByText("Food")).not.toBeOnTheScreen();
    });
    expect(fake.saved.has(FOOD.id)).toBe(false);
    expect(alert).toHaveBeenCalledWith(
      "Delete Food?",
      expect.stringContaining("Its budget, if it has one, is deleted"),
      expect.anything(),
    );
  });

  it("deletes nothing when the confirm is cancelled", async () => {
    answerAlerts("Cancel");
    const { user, sent } = await openManager();

    await user.press(screen.getByRole("button", { name: "Delete Food" }));

    expect(screen.getByText("Food")).toBeOnTheScreen();
    expect(sent.some(isWrite)).toBe(false);
  });

  it("keeps the category and says so when a delete fails", async () => {
    answerAlerts("Delete");
    const { user } = await openManager(failWrites);

    await user.press(screen.getByRole("button", { name: "Delete Food" }));

    expect(await screen.findByText(/^Could not reach Meridian/)).toBeOnTheScreen();
    expect(screen.getByText("Food")).toBeOnTheScreen();
  });
});
