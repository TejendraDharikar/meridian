"use client";

import {
  closestCenter,
  closestCorners,
  type CollisionDetection,
  getFirstCollision,
  pointerWithin,
  rectIntersection,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { useEffect, useRef } from "react";
import { type BoardColumns, PROJECT_STATUSES, statusOfHeaderDropId } from "../board";

function isColumnId(id: UniqueIdentifier): boolean {
  return PROJECT_STATUSES.some((status) => status === id);
}

/**
 * Collision detection for several sortable columns, after dnd-kit's multiple-containers recipe.
 * A plain "closest corners" check flips a card back and forth between two columns once it leaves
 * one (the emptied column becomes "closest"), which loops renders forever. Instead:
 * - with a keyboard (no pointer), use closest corners, which the keyboard coordinates expect;
 * - a column header under the pointer always wins (drop there = end of that column);
 * - otherwise use what is under the pointer, falling back to overlap;
 * - over a column that has cards, target the nearest card inside it;
 * - right after a card changes column, keep the last target until the layout has settled.
 */
export function useBoardCollisionDetection(columns: BoardColumns) {
  const lastOverId = useRef<UniqueIdentifier | null>(null);
  const justChangedColumn = useRef(false);
  const columnIsEmpty = (id: string) =>
    PROJECT_STATUSES.some((status) => status === id && columns[status].length === 0);
  const rememberFirst = (collisions: ReturnType<CollisionDetection>) => {
    lastOverId.current = getFirstCollision(collisions, "id") ?? lastOverId.current;
    return collisions;
  };

  useEffect(() => {
    // The new layout has rendered, so collisions are trustworthy again.
    const frame = requestAnimationFrame(() => {
      justChangedColumn.current = false;
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [columns]);

  const collisionDetection: CollisionDetection = (args) => {
    if (args.pointerCoordinates === null) {
      if (justChangedColumn.current && lastOverId.current !== null) {
        return [{ id: lastOverId.current }];
      }
      // A column shares its top-left corner with its first card, so only empty columns compete.
      return rememberFirst(
        closestCorners({
          ...args,
          droppableContainers: args.droppableContainers.filter(
            (container) => !isColumnId(container.id) || columnIsEmpty(String(container.id)),
          ),
        }),
      );
    }
    const underPointer = pointerWithin(args);
    // A column header under the pointer is an explicit "send it to this column" target, so it wins
    // over the card list next to it even while the layout is still settling.
    const header = underPointer.find((collision) => statusOfHeaderDropId(String(collision.id)));
    if (header) {
      lastOverId.current = header.id;
      return [header];
    }
    let overId = getFirstCollision(
      underPointer.length > 0 ? underPointer : rectIntersection(args),
      "id",
    );

    if (overId !== null && isColumnId(overId)) {
      const cardIds: readonly string[] =
        columns[PROJECT_STATUSES.find((status) => status === overId) ?? "PENDING"];
      if (cardIds.length > 0) {
        const nearest = closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((container) =>
            cardIds.includes(String(container.id)),
          ),
        });
        overId = nearest[0]?.id ?? overId;
      }
    }

    if (overId === null || justChangedColumn.current) {
      return lastOverId.current === null ? [] : [{ id: lastOverId.current }];
    }
    lastOverId.current = overId;
    return [{ id: overId }];
  };

  return {
    collisionDetection,
    /** Call when a drag moves a card into another column. */
    markColumnChange: () => {
      justChangedColumn.current = true;
    },
  };
}
