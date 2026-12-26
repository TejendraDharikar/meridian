import { useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { type Colors, MIN_TOUCH_SIZE, SPACING, useColors } from "@/lib/theme";
import { COLUMN_LABELS } from "./board";
import { ProjectCard } from "./project-card";
import { ProjectForm } from "./project-form";
import type { Project, ProjectStatus } from "./types";

const STATUS_COLORS: Record<ProjectStatus, keyof Colors> = {
  PENDING: "planUpcoming",
  ONGOING: "chartPrimary",
  DONE: "planDone",
};

/** Done starts closed once it holds more than this, so the page stays short. */
const DONE_COLLAPSE_THRESHOLD = 3;

interface ProjectSectionProps {
  status: ProjectStatus;
  /** In order. */
  projects: readonly Project[];
  /** Why the last change to a project failed. */
  failureOf: (projectId: string) => string | undefined;
  /** Without a position, the project goes last. */
  onMove: (projectId: string, status: ProjectStatus, position?: number) => void;
  onDelete: (projectId: string) => void;
}

/** Pending, Ongoing or Done, which opens and closes with its header. */
export function ProjectSection({
  status,
  projects,
  failureOf,
  onMove,
  onDelete,
}: Readonly<ProjectSectionProps>) {
  const colors = useColors();
  const [chosenOpen, setChosenOpen] = useState<boolean>();
  const [editingId, setEditingId] = useState<string>();
  const isOpen = chosenOpen ?? !(status === "DONE" && projects.length > DONE_COLLAPSE_THRESHOLD);
  const label = COLUMN_LABELS[status];

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${String(projects.length)}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => {
          setChosenOpen(!isOpen);
        }}
        style={styles.header}
      >
        <View style={[styles.dot, { backgroundColor: colors[STATUS_COLORS[status]] }]} />
        <Text style={[styles.title, { color: colors.ink }]}>
          {label} ({projects.length})
        </Text>
        <Text style={[styles.title, { color: colors.accent }]}>{isOpen ? "−" : "+"}</Text>
      </Pressable>
      {isOpen && projects.length === 0 ? (
        <Text style={{ color: colors.inkMuted }}>Nothing here yet.</Text>
      ) : null}
      {isOpen
        ? projects.map((project, index) =>
            project.id === editingId ? (
              <ProjectForm
                key={project.id}
                project={project}
                onClose={() => {
                  setEditingId(undefined);
                }}
              />
            ) : (
              <ProjectCard
                key={project.id}
                project={project}
                failure={failureOf(project.id)}
                isFirst={index === 0}
                isLast={index === projects.length - 1}
                onMoveBy={(places) => {
                  onMove(project.id, status, index + places);
                  // The card moves without the screen reader's focus noticing, so say it.
                  AccessibilityInfo.announceForAccessibility(
                    `${project.title} is now ${String(index + places + 1)} of ${String(projects.length)}`,
                  );
                }}
                onMoveTo={(target) => {
                  onMove(project.id, target);
                  AccessibilityInfo.announceForAccessibility(
                    `${project.title} moved to ${COLUMN_LABELS[target]}`,
                  );
                }}
                onEdit={() => {
                  setEditingId(project.id);
                }}
                onDelete={() => {
                  onDelete(project.id);
                }}
              />
            ),
          )
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  header: {
    minHeight: MIN_TOUCH_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  title: { fontSize: 20, fontWeight: "700" },
});
