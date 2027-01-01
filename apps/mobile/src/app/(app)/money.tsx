import { MoneyScreen } from "@/features/money/money-screen";
import { MoneyGate } from "@/features/money-lock/money-gate";

export default function MoneyRoute() {
  return (
    <MoneyGate>
      <MoneyScreen />
    </MoneyGate>
  );
}
