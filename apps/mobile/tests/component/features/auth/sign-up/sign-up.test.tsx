import { act, screen, userEvent, waitFor } from "@testing-library/react-native";
import { RESEND_COOLDOWN_SECONDS } from "@/features/auth/components/resend-code-button";
import { problem, USER } from "@tests/support/api-data";
import { json, type SentRequest } from "@tests/support/fake-fetch";
import { renderAuthRoutes } from "@tests/support/router";
import { makeSession } from "@tests/support/session";

const EMAIL = "sita@example.com";
const TICKET = "ticket-from-the-code-step";
const PASSWORD = "a long enough phrase";
const MS_PER_SECOND = 1000;

type Answers = Partial<Record<string, (request: SentRequest) => Response | Promise<Response>>>;

/** Answers each auth path with its handler; any other request is a test mistake. */
function answerBy(answers: Answers) {
  return (request: SentRequest) => {
    const handler = answers[request.path];
    if (!handler) throw new Error(`Unexpected request to ${request.path}`);
    return handler(request);
  };
}

const HAPPY_ANSWERS: Answers = {
  "/v1/auth/register": () => json({ email: EMAIL }, 202),
  "/v1/auth/verify-email": () => json({ ticket: TICKET }),
  "/v1/auth/verify-email/resend": () => json({ email: EMAIL }, 202),
  "/v1/auth/complete-registration": () => json({ ...USER, session: makeSession() }),
};

async function fillDetails(name = "Sita", email = EMAIL) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Name"), name);
  await user.type(screen.getByLabelText("Email"), email);
  await user.press(screen.getByRole("button", { name: "Continue" }));
}

async function enterCode(code = "123456") {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Code"), code);
  await user.press(screen.getByRole("button", { name: "Continue" }));
}

async function choosePassword(password = PASSWORD) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Password"), password);
  await user.press(screen.getByRole("button", { name: "Create account" }));
}

function bodyOf(sent: SentRequest[], path: string): unknown {
  const request = sent.find((each) => each.path === path);
  return request ? JSON.parse(request.body) : undefined;
}

describe("sign-up", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("goes from details to code to password and then shows Today", async () => {
    const { sent, session } = await renderAuthRoutes("/register", {
      answer: answerBy(HAPPY_ANSWERS),
    });

    await fillDetails();
    expect(await screen.findByText(`We sent a 6-digit code to ${EMAIL}.`)).toBeOnTheScreen();
    await enterCode();
    await choosePassword();

    expect(await screen.findByText("Today stub")).toBeOnTheScreen();
    expect(session.current()).toBeDefined();
    expect(bodyOf(sent, "/v1/auth/register")).toEqual({
      displayName: "Sita",
      email: EMAIL,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    expect(bodyOf(sent, "/v1/auth/verify-email")).toEqual({ email: EMAIL, code: "123456" });
    expect(bodyOf(sent, "/v1/auth/complete-registration")).toEqual({
      password: PASSWORD,
      ticket: TICKET,
    });
    expect(sent.every((each) => each.headers.get("X-Meridian-Client") === "mobile")).toBe(true);
  });

  it("opens from the login screen", async () => {
    await renderAuthRoutes("/login", { answer: answerBy({}) });

    await userEvent.setup().press(screen.getByText("Create an account"));

    expect(await screen.findByLabelText("Name")).toBeOnTheScreen();
  });

  describe("details step", () => {
    it("names each missing field and sends nothing", async () => {
      const { sent } = await renderAuthRoutes("/register", { answer: answerBy({}) });

      await userEvent.setup().press(screen.getByRole("button", { name: "Continue" }));

      expect(screen.getByText("Enter your name")).toBeOnTheScreen();
      expect(screen.getByText("Enter a valid email address")).toBeOnTheScreen();
      expect(sent).toHaveLength(0);
    });

    it("offers to log in when the email already has an account", async () => {
      await renderAuthRoutes("/register", {
        answer: answerBy({
          "/v1/auth/register": () => problem(409, "Conflict", "Email already registered."),
        }),
      });

      await fillDetails();

      expect(
        await screen.findByText("An account with this email already exists."),
      ).toBeOnTheScreen();
      await userEvent.setup().press(screen.getByText("Log in instead"));
      expect(await screen.findByRole("button", { name: "Log in" })).toBeOnTheScreen();
    });

    it("says when Meridian cannot be reached", async () => {
      await renderAuthRoutes("/register", {
        answer: () => Promise.reject(new TypeError("Network request failed")),
      });

      await fillDetails();

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not reach Meridian. Check your connection and try again.",
      );
    });
  });

  describe("code step", () => {
    it("shows a wrong code on the field and stays on the step", async () => {
      await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy({
          "/v1/auth/verify-email": () => problem(400, "Bad Request", "Invalid code."),
        }),
      });

      await enterCode();

      expect(
        await screen.findByText("That code is incorrect or has expired. Ask for a new one."),
      ).toBeOnTheScreen();
      expect(screen.queryByLabelText("Password")).not.toBeOnTheScreen();
    });

    it("rejects a code that is not 6 digits without sending it", async () => {
      const { sent } = await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy({}),
      });

      await enterCode("12");

      expect(await screen.findByText("Enter the 6-digit code from the email")).toBeOnTheScreen();
      expect(sent).toHaveLength(0);
    });

    it("waits a minute before offering a new code, then waits again after sending one", async () => {
      jest.useFakeTimers();
      const { sent } = await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy(HAPPY_ANSWERS),
      });
      expect(screen.getByRole("button", { name: /Send a new code in \d+s/ })).toBeDisabled();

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
      expect(screen.getByRole("button", { name: /Send a new code in \d+s/ })).toBeDisabled();
      expect(bodyOf(sent, "/v1/auth/verify-email/resend")).toEqual({ email: EMAIL });
    });

    it("asks to start again when it does not know the email", async () => {
      await renderAuthRoutes("/register/verify", { answer: answerBy({}) });

      expect(screen.getByText("We don't know which email the code went to.")).toBeOnTheScreen();
      await userEvent.setup().press(screen.getByText("Start again"));
      expect(await screen.findByLabelText("Name")).toBeOnTheScreen();
    });
  });

  describe("password step", () => {
    it("asks to start again when the app has no ticket", async () => {
      await renderAuthRoutes("/register/password", { answer: answerBy({}) });

      expect(
        screen.getByText("This step has expired. Start again to get a new code."),
      ).toBeOnTheScreen();
    });

    it("asks to start again when the ticket has expired", async () => {
      await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy({
          ...HAPPY_ANSWERS,
          "/v1/auth/complete-registration": () =>
            problem(401, "Unauthorized", "The ticket has expired."),
        }),
      });

      await enterCode();
      await choosePassword();

      expect(
        await screen.findByText("This step has expired. Start again to get a new code."),
      ).toBeOnTheScreen();
    });

    it("rejects a short password without sending it", async () => {
      const { sent } = await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy(HAPPY_ANSWERS),
      });

      await enterCode();
      await choosePassword("short");

      expect(await screen.findByText("Use at least 12 characters")).toBeOnTheScreen();
      expect(sent.map((each) => each.path)).not.toContain("/v1/auth/complete-registration");
    });

    it("stays signed out when saving the password fails", async () => {
      const { session } = await renderAuthRoutes(`/register/verify?email=${EMAIL}`, {
        answer: answerBy({
          ...HAPPY_ANSWERS,
          "/v1/auth/complete-registration": () =>
            problem(500, "Internal Server Error", "Something went wrong."),
        }),
      });

      await enterCode();
      await choosePassword();

      expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
      await waitFor(() => {
        expect(session.current()).toBeUndefined();
      });
    });
  });
});
