import { Alert, type AccessibilityActionEvent } from "react-native";

/**
 * What a long press on an entry (an activity or a transaction) offers: edit it or delete it.
 * Deleting always asks first, because it is easy to do by mistake on a phone.
 */

const EDIT_ACTION = "edit";
const DELETE_ACTION = "delete";

/** A long press is hard to find with a screen reader; its action menu offers both too. */
export const ENTRY_ACCESSIBILITY_ACTIONS = [
  { name: EDIT_ACTION, label: "Edit" },
  { name: DELETE_ACTION, label: "Delete" },
];

export interface EntryActions {
  onEdit: () => void;
  /** Called only once the user confirms. */
  onDelete: () => void;
}

/** Asks before deleting; `title` says what goes, e.g. "Delete this −NPR 450.00 expense?". */
export function confirmDelete(title: string, message: string, onDelete: () => void): void {
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: "Delete", style: "destructive", onPress: onDelete },
  ]);
}

/** The long-press menu: Edit, Delete (after a confirm) or Cancel. */
export function chooseEntryAction(
  heading: string,
  confirmTitle: string,
  { onEdit, onDelete }: EntryActions,
): void {
  Alert.alert(heading, undefined, [
    { text: "Edit", onPress: onEdit },
    {
      text: "Delete",
      style: "destructive",
      onPress: () => {
        confirmDelete(confirmTitle, heading, onDelete);
      },
    },
    { text: "Cancel", style: "cancel" },
  ]);
}

/** Runs the screen reader's chosen action; Delete still asks first. */
export function runEntryAccessibilityAction(
  { nativeEvent }: AccessibilityActionEvent,
  heading: string,
  confirmTitle: string,
  { onEdit, onDelete }: EntryActions,
): void {
  if (nativeEvent.actionName === EDIT_ACTION) onEdit();
  if (nativeEvent.actionName === DELETE_ACTION) confirmDelete(confirmTitle, heading, onDelete);
}
