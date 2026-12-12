import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { LogoutButton } from "@/features/auth/logout-button";
import { json } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

describe("LogoutButton", () => {
  it("logs out on the server and forgets the session", async () => {
    const { sent, session } = await renderScreen(<LogoutButton />, {
      session: makeSession(),
      answer: () => json({}, 204),
    });

    await userEvent.setup().press(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(session.current()).toBeUndefined();
    });
    const logout = sent.find((request) => request.path === "/v1/auth/logout");
    expect(JSON.parse(logout?.body ?? "")).toEqual({ refreshToken: "refresh-first" });
  });

  it("forgets this person's data saved on the phone", async () => {
    const { savedData } = await renderScreen(<LogoutButton />, {
      session: makeSession(),
      answer: () => json({}, 204),
    });
    const forget = jest.spyOn(savedData, "forget");

    await userEvent.setup().press(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(forget).toHaveBeenCalledTimes(1);
    });
  });

  it("forgets the session even when the server cannot be reached", async () => {
    const { session } = await renderScreen(<LogoutButton />, {
      session: makeSession(),
      answer: () => Promise.reject(new TypeError("Network request failed")),
    });

    await userEvent.setup().press(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => {
      expect(session.current()).toBeUndefined();
    });
  });
});
