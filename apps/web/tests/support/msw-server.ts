import { setupServer } from "msw/node";

/** One MSW server for all web tests. Each test adds its own handlers with `server.use(...)`. */
export const server = setupServer();
