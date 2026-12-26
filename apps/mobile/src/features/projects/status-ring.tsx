import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { RingChart } from "@/components/ring-chart";
import { type Colors, useColors } from "@/lib/theme";
import { COLUMN_LABELS, PROJECT_STATUSES } from "./board";
import type { Project, ProjectStatus } from "./types";

/** Not the sections' own colours: next to each other in a ring those are too alike. */
const RING_COLORS: Record<ProjectStatus, keyof Colors> = {
  PENDING: "sliceBlue",
  ONGOING: "sliceTeal",
  DONE: "sliceAmber",
};

function counted(count: number): string {
  return `${String(count)} ${count === 1 ? "project" : "projects"}`;
}

/** How the projects are split over pending, ongoing and done. */
export function StatusRing({ projects }: Readonly<{ projects: readonly Project[] }>) {
  const colors = useColors();
  return (
    <Card>
      <Heading size="card">How they stand</Heading>
      <RingChart
        title="Projects by status"
        slices={PROJECT_STATUSES.map((status) => ({
          key: status,
          label: COLUMN_LABELS[status],
          value: projects.filter((project) => project.status === status).length,
          color: colors[RING_COLORS[status]],
        }))}
        formatValue={counted}
        formatTotal={String}
        totalLabel={projects.length === 1 ? "project" : "projects"}
      />
    </Card>
  );
}
