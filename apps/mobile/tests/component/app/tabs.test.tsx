import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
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

  it("opens Plans and Projects from More, where Log out is too", async () => {
    await renderAuthRoutes("/", {
      session: makeSession(),
      answer: ({ path }) => json(path === "/v1/me" ? USER : { items: [], nextCursor: null }),
    });
    const user = userEvent.setup();

    await user.press(await screen.findByRole("tab", { name: /More/ }));
    expect(await screen.findByRole("button", { name: "Log out" })).toBeOnTheScreen();
    await user.press(screen.getByRole("link", { name: /Plans/ }));
    expect(await screen.findByRole("button", { name: "New plan" })).toBeOnTheScreen();
    await act(() => {
      router.back();
    });
    await user.press(await screen.findByRole("link", { name: /Projects/ }));

    expect(await screen.findByRole("button", { name: "New project" })).toBeOnTheScreen();
  });

  it("opens Settings from More", async () => {
    await renderAuthRoutes("/more", {
      session: makeSession(),
      answer: ({ path }) => json(path === "/v1/me" ? USER : { items: [], nextCursor: null }),
    });

    await userEvent.setup().press(await screen.findByRole("link", { name: /Settings/ }));

    expect(await screen.findByLabelText(`Email, ${USER.email}`)).toBeOnTheScreen();
  });

  it("refreshes Insights each time it is opened", async () => {
    const { sent } = await renderAuthRoutes("/more", {
      session: makeSession(),
      answer: (request) => json(request.path === "/v1/me" ? USER : makeInsights()),
    });
    const user = userEvent.setup();
    const loads = () => sent.filter((request) => request.path === "/v1/insights").length;

    await user.press(await screen.findByRole("link", { name: /Insights/ }));
    expect(await screen.findByText("6 activities")).toBeOnTheScreen();
    const firstLoads = loads();
    await user.press(screen.getByRole("tab", { name: /Gym/ }));
    await user.press(screen.getByRole("tab", { name: /More/ }));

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
