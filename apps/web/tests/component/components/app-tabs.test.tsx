import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppTabs } from "@/components/app-tabs";
import { pathnameMock } from "@tests/support/next-navigation-mock";

describe("AppTabs", () => {
  it("marks the current screen", () => {
    pathnameMock.current = "/money";

    render(<AppTabs />);

    expect(screen.getByRole("link", { name: "Money" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Today" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Today" })).toHaveAttribute("href", "/today");
  });

  it("offers four screens and More on phones, and every screen on wider ones, with icons hidden from screen readers", () => {
    pathnameMock.current = "/today";

    const { container } = render(<AppTabs />);

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Today",
      "Gym",
      "Money",
      "Insights",
      "More",
      "Plans",
      "Projects",
      "Metrics",
    ]);
    container.querySelectorAll("svg").forEach((icon) => {
      expect(icon).toHaveAttribute("aria-hidden", "true");
    });
  });
});
