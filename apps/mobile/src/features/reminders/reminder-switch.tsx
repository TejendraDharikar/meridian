import type { ReactNode } from "react";
import { Card } from "@/components/card";
import { SwitchRow } from "@/components/switch-row";

interface ReminderSwitchProps {
  name: string;
  about: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** Settings that matter only while it is on. */
  children?: ReactNode;
}

/** One kind of reminder, turned on or off. */
export function ReminderSwitch({ children, ...row }: Readonly<ReminderSwitchProps>) {
  return (
    <Card>
      <SwitchRow {...row} />
      {row.isOn ? children : null}
    </Card>
  );
}
