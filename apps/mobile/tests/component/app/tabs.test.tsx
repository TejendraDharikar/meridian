import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { USER } from "@tests/support/api-data";
import { json } from "@tests/support/fake-fetch";
import { makeInsights } from "@tests/support/insights-data";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";

describe("signed-in tabs", () => {
  it("opens on Today and switches to Money and Metrics", async () => {
    await renderAuthRoutes("/", { session: makeSession(), answer: () => new Response() });

    expect(await screen.findByText("Today stub")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("tab", { name: /Money/ }));

    expect(await screen.findByText("Money stub")).toBeOnTheScreen();
    await userEvent.setup().press(screen.getByRole("tab", { name: /Metrics/ }));

    expect(await screen.findByText("Metrics stub")).toBeOnTheScreen();
  });

  it("refreshes Insights each time it is opened", async () => {
    const { sent } = await renderAuthRoutes("/", {
      session: makeSession(),
      answer: (request) => json(request.path === "/v1/me" ? USER : makeInsights()),
    });
    const user = userEvent.setup();
    const loads = () => sent.filter((request) => request.path === "/v1/insights").length;

    await user.press(await screen.findByRole("tab", { name: /Insights/ }));
    expect(await screen.findByText("6 activities")).toBeOnTheScreen();
    const firstLoads = loads();
    await user.press(screen.getByRole("tab", { name: /Gym/ }));
    await user.press(screen.getByRole("tab", { name: /Insights/ }));

    await waitFor(() => {
      expect(loads()).toBeGreaterThan(firstLoads);
    });
  });

  it("shows the login screen instead when signed out", async () => {
    await renderAuthRoutes("/", { answer: () => new Response() });

    expect(await screen.findByRole("button", { name: "Log in" })).toBeOnTheScreen();
    expect(screen.queryByRole("tab", { name: /Money/ })).not.toBeOnTheScreen();
  });
});
