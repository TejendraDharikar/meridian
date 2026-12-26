import { useState } from "react";
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { PROJECT_STATUSES } from "./board";
import { ProjectForm } from "./project-form";
import { ProjectSection } from "./project-section";
import type { Project, ProjectStatus } from "./types";
import { StatusRing } from "./status-ring";
import { useDeleteProject, useMoveProject, useProjects } from "./use-projects";

const LOAD_FAILED = "Could not load your projects. Pull down to try again.";
const MOVE_FAILED = "Could not move the project. Please try again.";
const DELETE_FAILED = "Could not delete the project. Please try again.";

function inSection(projects: readonly Project[], status: ProjectStatus): Project[] {
  return projects
    .filter((project) => project.status === status)
    .sort((a, b) => a.position - b.position);
}

/** Projects: what is pending, ongoing and done, in the user's own order. */
export function ProjectsScreen() {
  const colors = useColors();
  const projects = useProjects();
  const moveProject = useMoveProject();
  const deleteProject = useDeleteProject();
  const [isAdding, setIsAdding] = useState(false);
  const { data, error } = projects;
  /** Why the last change to this project failed. Shown on its card, where the user is looking. */
  const failureOf = (projectId: string) => {
    if (moveProject.isError && moveProject.variables.projectId === projectId)
      return requestErrorMessage(moveProject.error, MOVE_FAILED);
    if (deleteProject.isError && deleteProject.variables === projectId)
      return requestErrorMessage(deleteProject.error, DELETE_FAILED);
    return undefined;
  };

  return (
    <SafeAreaView
      edges={["left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          // Without this, the first tap on a button only closes the keyboard.
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={projects.isRefetching}
              onRefresh={() => void projects.refetch()}
            />
          }
        >
          <OfflineNotice />
          {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
          {isAdding ? (
            <ProjectForm
              onClose={() => {
                setIsAdding(false);
              }}
            />
          ) : (
            <Button
              label="New project"
              onPress={() => {
                setIsAdding(true);
              }}
            />
          )}
          {data && data.length > 0 ? <StatusRing projects={data} /> : null}
          {data
            ? PROJECT_STATUSES.map((status) => (
                <ProjectSection
                  key={status}
                  status={status}
                  projects={inSection(data, status)}
                  failureOf={failureOf}
                  onMove={(projectId, target, position = inSection(data, target).length) => {
                    moveProject.mutate({ projectId, to: { status: target, position } });
                  }}
                  onDelete={(projectId) => {
                    deleteProject.mutate(projectId);
                  }}
                />
              ))
            : null}
          {data || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
