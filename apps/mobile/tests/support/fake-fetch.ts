export interface SentRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  headers: Headers;
  body: string;
}

/**
 * A fetch that records each request and answers from a handler. A handler that throws acts like a
 * dropped connection, as fetch rejects then.
 */
export function createFakeFetch(answer: (request: SentRequest) => Response | Promise<Response>) {
  const sent: SentRequest[] = [];
  const fetch = async (request: Request): Promise<Response> => {
    const record: SentRequest = {
      method: request.method,
      path: new URL(request.url).pathname,
      query: new URL(request.url).searchParams,
      headers: request.headers,
      body: await request.text(),
    };
    sent.push(record);
    return answer(record);
  };
  return { fetch, sent };
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** A request body as plain fields, without trusting its shape. */
export function readFields(body: string): Record<string, unknown> {
  const fields: unknown = JSON.parse(body || "{}");
  return typeof fields === "object" && fields !== null
    ? Object.fromEntries(Object.entries(fields))
    : {};
}

export function unauthorized(): Response {
  return json({ status: 401, title: "Unauthorized" }, 401);
}

export type Answers = Partial<
  Record<string, (request: SentRequest) => Response | Promise<Response>>
>;

/** Answers each auth path with its handler; any other request is a test mistake. */
export function answerBy(answers: Answers) {
  return (request: SentRequest) => {
    const handler = answers[request.path];
    if (!handler) throw new Error(`Unexpected request to ${request.path}`);
    return handler(request);
  };
}
