import type { Project } from "@/features/projects/types";

let nextProjectNumber = 1;

export function makeProject(overrides: Partial<Project> = {}): Project {
  const number = nextProjectNumber++;
  return {
    id: `0194f0c2-0000-7000-8000-${String(number).padStart(12, "0")}`,
    title: `Project ${String(number)}`,
    description: null,
    status: "PENDING",
    position: 0,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}
