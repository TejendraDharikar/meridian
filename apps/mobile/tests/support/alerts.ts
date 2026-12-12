import { Alert, type AlertButton } from "react-native";

/**
 * Answers the next alerts in turn by pressing the button with each text, e.g. "Edit", or "Delete"
 * then "Delete" for the menu and its confirm.
 */
export function answerAlerts(...buttonTexts: string[]) {
  const answers = [...buttonTexts];
  return jest.spyOn(Alert, "alert").mockImplementation((_title, _message, buttons) => {
    const text = answers.shift();
    buttons?.find((button: AlertButton) => button.text === text)?.onPress?.();
  });
}
