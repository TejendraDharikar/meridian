"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiClient } from "@/lib/api-client-context";
import { projectQueries } from "./project-queries";

/** Every project on the board. Fetches all pages, because a move needs the whole column. */
export function useProjects() {
  const query = useInfiniteQuery(projectQueries.board(useApiClient()));
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return query;
}
