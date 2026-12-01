import type { components } from "@meridian/contract";

export const TEST_USER: components["schemas"]["User"] = {
  id: "0194f0c2-0000-7000-8000-000000000001",
  email: "asha@example.com",
  displayName: "Asha",
  timeZone: "Asia/Kathmandu",
  currency: "NPR",
  createdAt: "2026-11-28T00:00:00.000Z",
};

export function problem(status: number, title: string, extra: Record<string, unknown> = {}) {
  return { type: "about:blank", title, status, ...extra };
}

export const PROBLEM_HEADERS = { "Content-Type": "application/problem+json" };
