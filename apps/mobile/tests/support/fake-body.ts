import type { BodyProfile } from "@/features/body/types";
import type { Metric, MetricEntry } from "@/features/metrics/types";
import { json, type SentRequest } from "./fake-fetch";
import { createFakeGym } from "./fake-gym";
import { createFakeMetrics } from "./fake-metrics";

interface FakeBodyOptions {
  profile: BodyProfile;
  metrics?: Metric[];
  entries?: MetricEntry[];
  gym?: Parameters<typeof createFakeGym>[0];
}

/** A server with a body profile, metrics and a gym. `override` answers a request first. */
export function createFakeBody(
  { profile, metrics = [], entries = [], gym = {} }: FakeBodyOptions,
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  let saved = profile;
  const fakeMetrics = createFakeMetrics({ metrics, entries });
  const fakeGym = createFakeGym(gym);

  const answer = (request: SentRequest): Response => {
    const overridden = override(request);
    if (overridden) return overridden;
    if (request.path === "/v1/body-profile") {
      if (request.method === "PUT") saved = JSON.parse(request.body) as BodyProfile;
      return json(saved);
    }
    const isMetrics = request.path.startsWith("/v1/metrics");
    return (isMetrics ? fakeMetrics : fakeGym).answer(request);
  };
  return { answer, profile: () => saved, metrics: fakeMetrics.metrics, values: fakeMetrics.values };
}
