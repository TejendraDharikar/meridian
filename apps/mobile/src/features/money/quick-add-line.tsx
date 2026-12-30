import { useState } from "react";
import { Keyboard, Text } from "react-native";
import { Button } from "@/components/button";
import { TextField } from "@/components/text-field";
import type { CalendarDate } from "@/lib/dates";
import { useColors } from "@/lib/theme";
import { type QuickFill, toQuickFill } from "./quick-fill";
import type { Category } from "./types";
import { useLoadedTransactions } from "./use-money";

interface QuickAddProps {
  currency: string;
  today: CalendarDate;
  categories: readonly Category[];
  onFill: (fill: QuickFill) => void;
}

/** Says what to check, naming the parts the line left open. */
function resultMessage({ missing }: QuickFill): string {
  if (missing.length === 0) return "Filled in below. Check it before adding.";
  return `Filled in below, except the ${missing.join(" and ")}. Check it before adding.`;
}

/** One line such as "450 momo yesterday" that fills in the form below. It never saves anything. */
export function QuickAdd({ currency, today, categories, onFill }: Readonly<QuickAddProps>) {
  const colors = useColors();
  const loadedTransactions = useLoadedTransactions();
  const [line, setLine] = useState("");
  const [message, setMessage] = useState<string>();

  const fillIn = () => {
    if (line.trim() === "") return;
    const fill = toQuickFill({
      line,
      currency,
      today,
      defaultDate: today,
      // An activity's category does not fit money, even if the line names it.
      categories: categories.filter(({ kind }) => kind !== "ACTIVITY"),
      earlier: loadedTransactions(),
    });
    setMessage(resultMessage(fill));
    onFill(fill);
    // The keyboard covers the fields that now need a look.
    Keyboard.dismiss();
  };

  return (
    <>
      <TextField
        label="Type it in one line"
        placeholder="450 momo yesterday"
        value={line}
        onChangeText={(text) => {
          setLine(text);
          setMessage(undefined);
        }}
        autoFocus
        returnKeyType="go"
        onSubmitEditing={fillIn}
      />
      <Button label="Fill in" variant="secondary" onPress={fillIn} />
      {message ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.inkMuted }}>
          {message}
        </Text>
      ) : null}
    </>
  );
}
