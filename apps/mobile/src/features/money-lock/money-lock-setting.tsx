import { SwitchRow } from "@/components/switch-row";
import { NoScreenLockNotice } from "./no-screen-lock-notice";
import { useMoneyLockActions, useMoneyLockState } from "./use-money-lock";

export function MoneyLockSetting() {
  const isOn = useMoneyLockState() !== "off";
  const { setOn, hasNoScreenLock } = useMoneyLockActions();
  return (
    <>
      <SwitchRow
        name="Lock Money"
        about="Hide amounts on this phone until you use your fingerprint or screen lock. Once unlocked, screenshots of the app are blocked."
        isOn={isOn}
        onChange={(isWanted) => void setOn(isWanted)}
      />
      {hasNoScreenLock ? <NoScreenLockNotice /> : null}
    </>
  );
}
