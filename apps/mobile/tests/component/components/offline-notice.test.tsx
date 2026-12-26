import { onlineManager } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react-native";
import { OfflineNotice } from "@/components/offline-notice";

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("OfflineNotice", () => {
  it("shows only while offline", async () => {
    await render(<OfflineNotice />);
    expect(screen.queryByText(/You're offline/)).toBeNull();

    await act(() => {
      onlineManager.setOnline(false);
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/You're offline/);

    await act(() => {
      onlineManager.setOnline(true);
    });
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });
});
