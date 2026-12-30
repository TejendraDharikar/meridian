/** The `week` that opens Insights on the last full week instead of this one. */
export const LAST_WEEK = "last";

/** What the Insights route understands. A type, not an interface, as the router asks for one. */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type InsightsParams = { week?: string };
