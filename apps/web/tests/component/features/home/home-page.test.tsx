import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HomePage } from "@/features/home/components/home-page";
import { FEATURES, HOME_DESCRIPTION, HOME_TITLE } from "@/features/home/content";

/** Search results cut longer ones off. */
const MAX_TITLE_LENGTH = 65;
const MAX_DESCRIPTION_LENGTH = 160;

describe("HomePage", () => {
  it("says what Meridian does under one main heading, and leads to sign up and log in", () => {
    render(<HomePage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    for (const { title } of FEATURES) {
      expect(screen.getByRole("heading", { name: title, level: 3 })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Start tracking" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
  });

  it("has a title and description that fit in search results", () => {
    expect(HOME_TITLE.length).toBeLessThanOrEqual(MAX_TITLE_LENGTH);
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(MAX_DESCRIPTION_LENGTH);
  });
});
