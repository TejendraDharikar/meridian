import { onlineManager } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { OfflineNotice } from "@/components/offline-notice";

describe("OfflineNotice", () => {
  it("stays out of the way while online", () => {
    render(<OfflineNotice />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("appears when the connection drops and goes when it returns", () => {
    render(<OfflineNotice />);

    act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByRole("status")).toHaveTextContent(
      "You're offline. You're seeing what's saved on this device. Changes on Today and Money are " +
        "kept and sent when you're back online; other changes need a connection.",
    );

    act(() => {
      onlineManager.setOnline(true);
    });
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
