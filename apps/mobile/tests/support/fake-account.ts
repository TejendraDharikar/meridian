import type { components } from "@meridian/contract";
import type { Session } from "@/lib/session";
import { problem, USER } from "./api-data";
import { json, readFields, type SentRequest } from "./fake-fetch";

type User = components["schemas"]["User"];

export const PASSWORD = "correct horse battery";
export const EMAIL_CODE = "123456";
export const TAKEN_EMAIL = "taken@example.com";

/** A 400 that blames one field, as the API sends it. */
export function fieldProblem(field: string, message = "Not right."): Response {
  return json(
    {
      type: "about:blank",
      status: 400,
      title: "Bad Request",
      errors: [{ path: `/body/${field}`, message }],
    },
    400,
  );
}

/**
 * An account that remembers changes and checks the password and code. `override` answers a request
 * first; return undefined to let the account answer.
 */
export function createFakeAccount(
  nextSession: Session,
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
) {
  let user: User = USER;

  const answerMe = (request: SentRequest): Response => {
    const { displayName, currency, password } = readFields(request.body);
    if (request.method === "DELETE") {
      return password === PASSWORD ? new Response(null, { status: 204 }) : fieldProblem("password");
    }
    if (request.method === "PATCH") {
      user = {
        ...user,
        ...(typeof displayName === "string" ? { displayName } : {}),
        ...(typeof currency === "string" ? { currency } : {}),
      };
    }
    return json(user);
  };

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const answered = override(request);
    if (answered) return answered;
    if (request.path === "/v1/me") return answerMe(request);
    if (request.path === "/v1/categories") return json({ items: [], nextCursor: null });
    const { currentPassword, newEmail, code } = readFields(request.body);
    if (request.path === "/v1/me/email/verify") {
      if (code !== EMAIL_CODE) return fieldProblem("code");
      user = { ...user, email: String(newEmail) };
      return json(user);
    }
    if (currentPassword !== PASSWORD) return fieldProblem("currentPassword");
    if (request.path === "/v1/me/password") return json({ ...user, session: nextSession });
    if (request.path === "/v1/me/email") {
      if (newEmail === TAKEN_EMAIL) return problem(409, "Conflict", "Taken.");
      return json({ email: newEmail }, 202);
    }
    throw new Error(`Unexpected ${request.method} ${request.path}`);
  };

  return { answer };
}
