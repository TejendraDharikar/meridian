import { screen, userEvent, waitFor } from "@testing-library/react-native";
import { LoginScreen } from "@/features/auth/login-screen";
import { problem, USER } from "@tests/support/api-data";
import { json } from "@tests/support/fake-fetch";
import { renderScreen } from "@tests/support/render";
import { makeSession } from "@tests/support/session";

async function logIn(email = "sita@example.com", password = "correct horse battery") {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), password);
  await user.press(screen.getByRole("button", { name: "Log in" }));
}

describe("LoginScreen", () => {
  it("keeps the session the server starts for the app", async () => {
    const session = makeSession();
    const { sent, session: keeper } = await renderScreen(<LoginScreen />, {
      answer: () => json({ ...USER, session }),
    });

    await logIn(" sita@example.com ");

    await waitFor(() => {
      expect(keeper.current()).toEqual(session);
    });
    expect(sent[0]?.path).toBe("/v1/auth/login");
    expect(sent[0]?.headers.get("X-Meridian-Client")).toBe("mobile");
    expect(JSON.parse(sent[0]?.body ?? "")).toEqual({
      email: "sita@example.com",
      password: "correct horse battery",
    });
  });

  it("drops data another person left on the phone before signing in", async () => {
    const { savedData, session: keeper } = await renderScreen(<LoginScreen />, {
      answer: () => json({ ...USER, session: makeSession() }),
    });
    const forget = jest.spyOn(savedData, "forget");

    await logIn();

    await waitFor(() => {
      expect(keeper.current()).toBeDefined();
    });
    expect(forget).toHaveBeenCalledTimes(1);
  });

  it("names each missing field and sends nothing", async () => {
    const { sent } = await renderScreen(<LoginScreen />, { answer: () => json(USER) });

    await userEvent.setup().press(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByText("Enter a valid email address")).toBeOnTheScreen();
    expect(screen.getByText("Enter your password")).toBeOnTheScreen();
    expect(sent).toHaveLength(0);
  });

  it("shows the server's reason when the password is wrong", async () => {
    const { session } = await renderScreen(<LoginScreen />, {
      answer: () => problem(401, "Unauthorized", "Email or password is incorrect."),
    });

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(session.current()).toBeUndefined();
  });

  it("warns when only a few attempts are left", async () => {
    await renderScreen(<LoginScreen />, {
      answer: () =>
        problem(401, "Unauthorized", "Email or password is incorrect.", {
          RateLimit: '"credentials"; r=40; t=540, "account"; r=2; t=300',
        }),
    });

    await logIn();

    expect(
      await screen.findByText("2 attempts left. The count resets in 5 minutes."),
    ).toBeOnTheScreen();
  });

  it("says how long to wait after too many attempts", async () => {
    await renderScreen(<LoginScreen />, {
      answer: () =>
        problem(429, "Too Many Requests", "Too many attempts. Try again in 15 minutes."),
    });

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many attempts. Try again in 15 minutes.",
    );
  });

  it("says when Meridian cannot be reached", async () => {
    await renderScreen(<LoginScreen />, {
      answer: () => Promise.reject(new TypeError("Network request failed")),
    });

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach Meridian. Check your connection and try again.",
    );
  });

  it("does not sign in when the server answers without a session", async () => {
    const { session } = await renderScreen(<LoginScreen />, { answer: () => json(USER) });

    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not log in. Please try again.",
    );
    expect(session.current()).toBeUndefined();
  });
});
