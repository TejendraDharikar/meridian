import { screen, userEvent } from "@testing-library/react-native";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";

describe("signed-in tabs", () => {
  it("opens on Today and switches to Money", async () => {
    await renderAuthRoutes("/", { session: makeSession(), answer: () => new Response() });

    expect(await screen.findByText("Today stub")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("tab", { name: /Money/ }));

    expect(await screen.findByText("Money stub")).toBeOnTheScreen();
  });

  it("shows the login screen instead when signed out", async () => {
    await renderAuthRoutes("/", { answer: () => new Response() });

    expect(await screen.findByRole("button", { name: "Log in" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: /Money/ })).not.toBeOnTheScreen();
  });
});
