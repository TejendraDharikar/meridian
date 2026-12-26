/** Cache keys for metrics, shared by the screen and the writes that change them. */
export const metricKeys = {
  all: ["metrics"] as const,
  list: ["metrics", "list"] as const,
  /** Without today in it, so after midnight offline the values already loaded still show. */
  entries: (metricId: string) => ["metrics", "entries", metricId] as const,
};
