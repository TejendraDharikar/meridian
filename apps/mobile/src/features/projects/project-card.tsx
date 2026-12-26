import { Alert, StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";
import { COLUMN_LABELS, PROJECT_STATUSES } from "./board";
import type { Project, ProjectStatus } from "./types";

/** Asks which of the other two sections to move to; Android's dialog has room for just that. */
function chooseSection(project: Project, onChoose: (status: ProjectStatus) => void) {
  const others = PROJECT_STATUSES.filter((status) => status !== project.status);
  Alert.alert(`Move ${project.title} to`, undefined, [
    { text: "Cancel", style: "cancel" },
    ...others.map((status) => ({
      text: COLUMN_LABELS[status],
      onPress: () => {
        onChoose(status);
      },
    })),
  ]);
}

interface ProjectCardProps {
  project: Project;
  /** Why the last change to it failed. */
  failure: string | undefined;
  isFirst: boolean;
  isLast: boolean;
  /** Moves it within its section, by one place. */
  onMoveBy: (places: 1 | -1) => void;
  onMoveTo: (status: ProjectStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** One project, with buttons to move it, edit it or delete it. */
export function ProjectCard(props: Readonly<ProjectCardProps>) {
  const { project, failure, isFirst, isLast, onMoveBy, onMoveTo, onEdit, onDelete } = props;
  const colors = useColors();
  return (
    <Card>
      <Heading size="card">{project.title}</Heading>
      {project.description ? (
        <Text style={{ color: colors.inkMuted }}>{project.description}</Text>
      ) : null}
      {failure ? <Notice message={failure} /> : null}
      <View style={styles.actions}>
        <TextButton
          label="↑"
          accessibilityLabel={`Move ${project.title} up`}
          isDisabled={isFirst}
          onPress={() => {
            onMoveBy(-1);
          }}
        />
        <TextButton
          label="↓"
          accessibilityLabel={`Move ${project.title} down`}
          isDisabled={isLast}
          onPress={() => {
            onMoveBy(1);
          }}
        />
        <TextButton
          label="Move to…"
          accessibilityLabel={`Move ${project.title} to another section`}
          onPress={() => {
            chooseSection(project, onMoveTo);
          }}
        />
        <TextButton label="Edit" accessibilityLabel={`Edit ${project.title}`} onPress={onEdit} />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${project.title}`}
          tone="danger"
          onPress={() => {
            confirmDelete(`Delete ${project.title}?`, "This cannot be undone.", onDelete);
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", marginLeft: -SPACING.sm },
});
