import { IsRestoringProvider, onlineManager } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LinesSkeleton, ListSkeleton } from "@/components/ui/skeleton";

describe("skeletons", () => {
  it("announce what is loading once, and hide the shapes from screen readers", () => {
    const { container } = render(<ListSkeleton label="Loading plans…" rows={2} />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading plans…");
    const shapes = container.querySelectorAll("[aria-hidden='true']");
    expect(shapes.length).toBeGreaterThan(0);
  });

  it("say the data is not saved on this device instead of loading forever offline", () => {
    onlineManager.setOnline(false);

    render(<ListSkeleton label="Loading plans…" />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "Not saved on this device yet. It loads when you're back online.",
    );
  });

  it("keep loading offline while saved data is still being restored", () => {
    onlineManager.setOnline(false);

    render(
      <IsRestoringProvider value={true}>
        <ListSkeleton label="Loading plans…" />
      </IsRestoringProvider>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Loading plans…");
  });

  it("pulse only when motion is allowed", () => {
    const { container } = render(<LinesSkeleton label="Loading values…" lines={2} />);

    container.querySelectorAll("[aria-hidden='true']").forEach((shape) => {
      expect(shape.className).toContain("motion-safe:animate-pulse");
    });
  });
});
