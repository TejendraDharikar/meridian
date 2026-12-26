"use client";

import { ListSkeleton } from "@/components/ui/skeleton";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadError } from "@/components/ui/load-error";
import { useProjects } from "../api/use-projects";
import { useMoveProject } from "../api/use-project-mutations";
import type { Project, ProjectStatus } from "../types";
import { NewProjectForm } from "./new-project-form";
import { ProjectBoard } from "./project-board";
import { ProjectsHero } from "./projects-hero";

function countByColumn(projects: Project[]): Record<ProjectStatus, number> {
  const counts: Record<ProjectStatus, number> = { PENDING: 0, ONGOING: 0, DONE: 0 };
  for (const project of projects) counts[project.status] += 1;
  return counts;
}

/**
 * Projects: an overview and a Pending / Ongoing / Done board with drag-and-drop. Columns sit side by
 * side on wider screens and are stacked (and collapsible) on phones.
 */
export function ProjectsScreen() {
  const projectsQuery = useProjects();
  const moveProject = useMoveProject();
  const [isAdding, setIsAdding] = useState(false);
  // Stable between renders, so the board only re-syncs when the data really changes.
  const projects = useMemo(
    () => projectsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [projectsQuery.data],
  );

  return (
    <div data-area="projects" data-wide className="flex flex-col gap-6">
      <ProjectsHero counts={countByColumn(projects)} total={projects.length} />
      {isAdding ? (
        <section
          aria-labelledby="new-project-heading"
          className="rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in"
        >
          <h2 id="new-project-heading" className="mb-4 font-display text-xl font-bold">
            New project
          </h2>
          <NewProjectForm
            onClose={() => {
              setIsAdding(false);
            }}
          />
        </section>
      ) : (
        <Button
          className="self-start"
          onClick={() => {
            setIsAdding(true);
          }}
        >
          New project
        </Button>
      )}
      {moveProject.isError ? (
        <FormAlert>
          We could not move that project. It is back where it was, so please try again.
        </FormAlert>
      ) : null}
      {projectsQuery.isPending ? (
        <ListSkeleton label="Loading your board…" />
      ) : !projectsQuery.data ? (
        <LoadError onRetry={() => void projectsQuery.refetch()}>
          We could not load your projects.
        </LoadError>
      ) : (
        <ProjectBoard projects={projects} onMove={moveProject.move} />
      )}
    </div>
  );
}
