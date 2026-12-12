import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { createApiClient } from "@/lib/api-client";
import { ServicesProvider } from "@/lib/services";
import { createSessionKeeper, type Session } from "@/lib/session";
import { TEST_WEB_URL } from "./env";
import { createFakeFetch, type SentRequest } from "./fake-fetch";
import { createFakeSecureStorage } from "./session";

// Lets safe-area views lay out without a real device.
const TEST_SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

interface RenderScreenOptions {
  /** The API's answer to each request. */
  answer: (request: SentRequest) => Response | Promise<Response>;
  /** Signed in with this session; signed out when left out. */
  session?: Session;
}

/** Renders a screen with the app's providers, a fake network and fake secure storage. */
export async function renderScreen(ui: ReactElement, { answer, session }: RenderScreenOptions) {
  // No garbage collection: its 5-minute timers would keep Jest running after the tests.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const keeper = createSessionKeeper(createFakeSecureStorage().storage);
  if (session) await keeper.save(session);
  const { fetch, sent } = createFakeFetch(answer);
  const api = createApiClient({
    webUrl: TEST_WEB_URL,
    session: keeper,
    onSignedOut: jest.fn(),
    fetch,
  });
  await render(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA}>
      <QueryClientProvider client={queryClient}>
        <ServicesProvider services={{ api, session: keeper }}>{ui}</ServicesProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return { sent, session: keeper, queryClient };
}
