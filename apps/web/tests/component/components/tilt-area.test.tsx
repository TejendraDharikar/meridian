import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TiltArea } from "@/components/ui/tilt-area";

const MAX_DEGREES = 10;

function renderCard(): HTMLElement {
  render(<TiltArea maxDegrees={MAX_DEGREES}>Card</TiltArea>);
  const card = screen.getByText("Card");
  vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 200, 100));
  return card;
}

function tiltOf(card: HTMLElement) {
  return [card.style.getPropertyValue("--tilt-x"), card.style.getPropertyValue("--tilt-y")];
}

describe("TiltArea", () => {
  it("leans towards the mouse and lies flat again when it leaves", () => {
    const card = renderCard();

    fireEvent.pointerMove(card, { pointerType: "mouse", clientX: 200, clientY: 25 });
    expect(tiltOf(card)).toEqual(["5.00deg", "10.00deg"]);

    fireEvent.pointerLeave(card, { pointerType: "mouse" });
    expect(tiltOf(card)).toEqual(["", ""]);
  });

  it("ignores touch", () => {
    const card = renderCard();

    fireEvent.pointerMove(card, { pointerType: "touch", clientX: 200, clientY: 25 });

    expect(tiltOf(card)).toEqual(["", ""]);
  });
});
