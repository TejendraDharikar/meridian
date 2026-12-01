import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";

/** Types a code into the six code boxes the way a person does: click the first, then type. */
export async function typeCode(user: UserEvent, code: string): Promise<void> {
  await user.click(screen.getByLabelText("Digit 1 of 6"));
  await user.keyboard(code);
}
