import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { RESEND_COOLDOWN_SECONDS } from "@/features/auth/components/resend-code-button";
import { problem, USER } from "@tests/support/api-data";
import { answerBy, json, type Answers, type SentRequest } from "@tests/support/fake-fetch";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";

const EMAIL = "sita@example.com";
const TICKET = "reset-ticket";
const PASSWORD = "a brand new long phrase";
const MS_PER_SECOND = 1000;
const VERIFY_URL = `/forgot-password/verify?email=${EMAIL}`;

const HAPPY_ANSWERS: Answers = {
  "/v1/auth/password-reset/request": () => json({ email: EMAIL }, 202),
  "/v1/auth/password-reset/verify": () => json({ ticket: TICKET }),
  "/v1/auth/password-reset/confirm": () => json({ ...USER, session: makeSession() }),
};

async function sendCodeTo(email = EMAIL) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Email"), email);
  await user.press(screen.getByRole("button", { name: "Send code" }));
}

async function enterCode(code = "654321") {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Code"), code);
  await user.press(screen.getByRole("button", { name: "Continue" }));
}

async function setNewPassword(password = PASSWORD) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Password"), password);
  await user.press(screen.getByRole("button", { name: "Set new password" }));
}

function bodyOf(sent: SentRequest[], path: string): unknown {
  const request = sent.find((each) => each.path === path);
  return request ? JSON.parse(request.body) : undefined;
}

describe("password reset", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("goes from the login screen through code and new password to Today", async () => {
    const { sent, session } = await renderAuthRoutes("/login", {
      answer: answerBy(HAPPY_ANSWERS),
    });

    await userEvent.setup().press(screen.getByText("Forgot password?"));
    await sendCodeTo();
    expect(await screen.findByText(`We sent a 6-digit code to ${EMAIL}.`)).toBeOnTheScreen();
    await enterCode();
    expect(
      await screen.findByText("At least 12 characters. This logs you out on every other device."),
    ).toBeOnTheScreen();
    await setNewPassword();

    expect(await screen.findByText("Today stub")).toBeOnTheScreen();
    expect(session.current()).toBeDefined();
    expect(bodyOf(sent, "/v1/auth/password-reset/request")).toEqual({ email: EMAIL });
    expect(bodyOf(sent, "/v1/auth/password-reset/verify")).toEqual({
      email: EMAIL,
      code: "654321",
    });
    expect(bodyOf(sent, "/v1/auth/password-reset/confirm")).toEqual({
      password: PASSWORD,
      ticket: TICKET,
    });
  });

  describe("email step", () => {
    it("names the email it could not find and offers sign-up", async () => {
      await renderAuthRoutes("/forgot-password", {
        answer: answerBy({
          "/v1/auth/password-reset/request": () => problem(404, "Not Found", "No account."),
        }),
      });

      await sendCodeTo("ram@example.com");

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "We couldn't find an account for ram@example.com. Try another email, or sign up.",
      );
      await userEvent.setup().press(screen.getByText("Sign up"));
      expect(await screen.findByLabelText("Name")).toBeOnTheScreen();
    });

    it("rejects an invalid email without sending it", async () => {
      const { sent } = await renderAuthRoutes("/forgot-password", { answer: answerBy({}) });

      await sendCodeTo("not-an-email");

      expect(await screen.findByText("Enter a valid email address")).toBeOnTheScreen();
      expect(sent).toHaveLength(0);
    });

    it("says how long to wait after too many requests", async () => {
      await renderAuthRoutes("/forgot-password", {
        answer: answerBy({
          "/v1/auth/password-reset/request": () =>
            problem(429, "Too Many Requests", "Too many attempts. Try again in 15 minutes."),
        }),
      });

      await sendCodeTo();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Too many attempts. Try again in 15 minutes.",
      );
    });

    it("goes back to log in", async () => {
      await renderAuthRoutes("/forgot-password", { answer: answerBy({}) });

      await userEvent.setup().press(screen.getByText("Back to log in"));

      expect(await screen.findByRole("button", { name: "Log in" })).toBeOnTheScreen();
    });
  });

  it("shows a wrong code on the field", async () => {
    await renderAuthRoutes(VERIFY_URL, {
      answer: answerBy({
        "/v1/auth/password-reset/verify": () => problem(400, "Bad Request", "Invalid code."),
      }),
    });

    await enterCode();

    expect(
      await screen.findByText("That code is incorrect or has expired. Ask for a new one."),
    ).toBeOnTheScreen();
  });

  it("asks for a new code with a fresh reset request", async () => {
    jest.useFakeTimers();
    const { sent } = await renderAuthRoutes(VERIFY_URL, { answer: answerBy(HAPPY_ANSWERS) });
    // The countdown sets a new one-second timer after each tick, so step through them.
    for (let second = 0; second < RESEND_COOLDOWN_SECONDS; second++) {
      await act(() => {
        jest.advanceTimersByTime(MS_PER_SECOND);
      });
    }

    await userEvent
      .setup({
        advanceTimers: (ms) => {
          jest.advanceTimersByTime(ms);
        },
      })
      .press(screen.getByRole("button", { name: "Send a new code" }));

    expect(
      await screen.findByText("If the email is registered, a new code is on its way."),
    ).toBeOnTheScreen();
    expect(bodyOf(sent, "/v1/auth/password-reset/request")).toEqual({ email: EMAIL });
  });

  it("asks to start again when the ticket has expired, and stays signed out", async () => {
    const { session } = await renderAuthRoutes(VERIFY_URL, {
      answer: answerBy({
        ...HAPPY_ANSWERS,
        "/v1/auth/password-reset/confirm": () =>
          problem(401, "Unauthorized", "The ticket has expired."),
      }),
    });

    await enterCode();
    await setNewPassword();

    expect(
      await screen.findByText("This step has expired. Start again to get a new code."),
    ).toBeOnTheScreen();
    await waitFor(() => {
      expect(session.current()).toBeUndefined();
    });
    await userEvent.setup().press(screen.getByText("Start again"));
    expect(await screen.findByRole("button", { name: "Send code" })).toBeOnTheScreen();
  });
});
