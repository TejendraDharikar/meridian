import {
  createApiClient,
  REQUEST_TIMEOUT_MS,
  RequestTimeoutError,
  withTimeout,
} from "@/lib/api-client";
import { createSessionKeeper, type Session } from "@/lib/session";
import { createFakeFetch, json, unauthorized, type SentRequest } from "@tests/support/fake-fetch";
import { createFakeSecureStorage, makeSession } from "@tests/support/session";
import { TEST_WEB_URL } from "@tests/support/env";

const ME = { id: "u1", email: "sita@example.com", displayName: "Sita" };
const REFRESH_PATH = "/v1/auth/refresh";

/** A client for a phone signed in with `session` (null: signed out), answered by `answer`. */
async function setUp(
  answer: (request: SentRequest) => Response | Promise<Response>,
  session: Session | null = makeSession(),
) {
  const keeper = createSessionKeeper(createFakeSecureStorage().storage);
  if (session) await keeper.save(session);
  const onSignedOut = jest.fn();
  const { fetch, sent } = createFakeFetch(answer);
  const api = createApiClient({ webUrl: TEST_WEB_URL, session: keeper, onSignedOut, fetch });
  return { api, keeper, onSignedOut, sent };
}

/** The API: /v1/me accepts only `access-<accepted>`; refresh answers with `refresh`. */
function apiAccepting(accepted: string, refresh: () => Response | Promise<Response>) {
  return (request: SentRequest) => {
    if (request.path === REFRESH_PATH) return refresh();
    return request.headers.get("Authorization") === `Bearer access-${accepted}`
      ? json(ME)
      : unauthorized();
  };
}

const bearerTokens = (sent: SentRequest[]) =>
  sent.filter((r) => r.path !== REFRESH_PATH).map((r) => r.headers.get("Authorization"));

describe("createApiClient", () => {
  it("marks every call as the mobile app's and sends the access token", async () => {
    const { api, sent } = await setUp(() => json(ME));

    const { data } = await api.GET("/v1/me");

    expect(data).toEqual(ME);
    expect(sent[0]?.headers.get("X-Meridian-Client")).toBe("mobile");
    expect(sent[0]?.headers.get("Authorization")).toBe("Bearer access-first");
  });

  it("sends no token when signed out", async () => {
    const { api, sent } = await setUp(() => unauthorized(), null);

    const { response } = await api.GET("/v1/me");

    expect(response.status).toBe(401);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.headers.has("Authorization")).toBe(false);
  });

  it("refreshes an expired token once, keeps the new session and retries", async () => {
    const { api, keeper, sent } = await setUp(
      apiAccepting("second", () => json(makeSession("second"))),
    );

    const { data } = await api.GET("/v1/me");

    expect(data).toEqual(ME);
    const refresh = sent.find((r) => r.path === REFRESH_PATH);
    expect(refresh?.headers.get("X-Meridian-Client")).toBe("mobile");
    expect(JSON.parse(refresh?.body ?? "")).toEqual({ refreshToken: "refresh-first" });
    expect(bearerTokens(sent)).toEqual(["Bearer access-first", "Bearer access-second"]);
    expect(keeper.current()?.refreshToken).toBe("refresh-second");
  });

  it("shares one refresh between calls that fail together", async () => {
    let answerRefresh: (response: Response) => void = () => undefined;
    const refreshAnswer = new Promise<Response>((resolve) => {
      answerRefresh = resolve;
    });
    const { api, sent } = await setUp(apiAccepting("second", () => refreshAnswer));

    const calls = Promise.all([api.GET("/v1/me"), api.GET("/v1/me")]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    answerRefresh(json(makeSession("second")));
    const results = await calls;

    expect(results.map((result) => result.data)).toEqual([ME, ME]);
    expect(sent.filter((r) => r.path === REFRESH_PATH)).toHaveLength(1);
  });

  it("retries with the new token, without refreshing again, when another call refreshed first", async () => {
    const { api, keeper, sent } = await setUp((request) => {
      if (request.path === REFRESH_PATH) return json(makeSession("third"));
      if (request.headers.get("Authorization") === "Bearer access-first") {
        // The token changes while this call is on its way.
        return keeper.save(makeSession("second")).then(unauthorized);
      }
      return json(ME);
    });

    const { data } = await api.GET("/v1/me");

    expect(data).toEqual(ME);
    expect(sent.filter((r) => r.path === REFRESH_PATH)).toHaveLength(0);
    expect(bearerTokens(sent)).toEqual(["Bearer access-first", "Bearer access-second"]);
  });

  it("signs out when the server refuses the refresh token", async () => {
    const { api, keeper, onSignedOut } = await setUp(apiAccepting("second", unauthorized));

    const { response } = await api.GET("/v1/me");

    expect(response.status).toBe(401);
    expect(keeper.current()).toBeUndefined();
    expect(onSignedOut).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the connection drops", () => Promise.reject(new TypeError("Network request failed"))],
    ["the server is busy", () => json({ status: 429, title: "Too Many Requests" }, 429)],
    ["the server fails", () => json({ status: 500, title: "Internal Server Error" }, 500)],
    ["the answer is not a session", () => json({ accessToken: "" })],
  ])("keeps the session when %s during a refresh", async (_case, refresh) => {
    const { api, keeper, onSignedOut, sent } = await setUp(apiAccepting("second", refresh));

    const { response } = await api.GET("/v1/me");

    expect(response.status).toBe(401);
    expect(keeper.current()?.refreshToken).toBe("refresh-first");
    expect(onSignedOut).not.toHaveBeenCalled();
    expect(bearerTokens(sent)).toEqual(["Bearer access-first"]);
  });

  it("does not refresh when signing in is refused", async () => {
    const { api, sent, onSignedOut } = await setUp(() => unauthorized(), null);

    const { response } = await api.POST("/v1/auth/login", {
      body: { email: "sita@example.com", password: "wrong" },
    });

    expect(response.status).toBe(401);
    expect(sent.map((r) => r.path)).toEqual(["/v1/auth/login"]);
    expect(onSignedOut).not.toHaveBeenCalled();
  });
});

describe("withTimeout", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("gives up on a request that gets no answer, as a network failure", async () => {
    jest.useFakeTimers();
    const send = withTimeout(() => new Promise<Response>(() => undefined), REQUEST_TIMEOUT_MS);

    const answer = send(new Request(`${TEST_WEB_URL}/v1/me`));
    jest.advanceTimersByTime(REQUEST_TIMEOUT_MS);

    await expect(answer).rejects.toBeInstanceOf(RequestTimeoutError);
    await expect(answer).rejects.toBeInstanceOf(TypeError);
  });

  it("passes on an answer that arrives in time", async () => {
    const send = withTimeout(() => Promise.resolve(json(ME)), REQUEST_TIMEOUT_MS);

    const response = await send(new Request(`${TEST_WEB_URL}/v1/me`));

    expect(response.status).toBe(200);
  });
});
