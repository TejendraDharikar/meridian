import type { QueryClient } from "@tanstack/react-query";
import { createApiClient } from "./api-client";
import { appConfig } from "./config";
import type { Services } from "./services";
import { createSessionKeeper } from "./session";

/**
 * The app's one API client and session. When the server ends the session, the cached screens are
 * dropped too, so the next person to sign in on this phone sees none of them.
 */
export function createAppServices(queryClient: QueryClient): Services {
  const session = createSessionKeeper();
  const api = createApiClient({
    webUrl: appConfig.webUrl,
    session,
    onSignedOut: () => {
      queryClient.clear();
    },
  });
  return { api, session };
}
