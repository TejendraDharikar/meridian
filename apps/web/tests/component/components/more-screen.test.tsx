import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { MoreScreen } from "@/components/more-screen";

it("links to the screens that do not fit in the phone's tab bar", () => {
  render(<MoreScreen />);

  expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
    "/plans",
    "/projects",
    "/metrics",
  ]);
});
