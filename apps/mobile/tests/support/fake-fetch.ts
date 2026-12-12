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

export function unauthorized(): Response {
  return json({ status: 401, title: "Unauthorized" }, 401);
}
