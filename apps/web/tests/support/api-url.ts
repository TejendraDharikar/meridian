/** Absolute base URL for tests: Node's fetch needs one, and MSW matches on it. */
export const TEST_API_BASE_URL = "http://localhost";

export function apiUrl(path: string): string {
  return `${TEST_API_BASE_URL}${path}`;
}
