import { act, screen } from "@testing-library/react-native";
import { isValidElement } from "react";

/** Pulls a list down to refresh it. The fake scroll view does not render its refresh control. */
export async function pullToRefresh(listTestId: string): Promise<void> {
  const control: unknown = screen.getByTestId(listTestId).props.refreshControl;
  if (!isValidElement<{ onRefresh: () => void }>(control)) {
    throw new Error(`${listTestId} cannot be pulled to refresh`);
  }
  await act(() => {
    control.props.onRefresh();
  });
}
