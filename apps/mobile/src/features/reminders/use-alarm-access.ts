import { useEffect, useState } from "react";
import type { AlarmAccess } from "@/lib/alarms";
import { useServices } from "@/lib/services";
import { useLastOpenedAt } from "./use-reminders";

/** What Android allows, checked again each time the user comes back from its settings. */
export function useAlarmAccess() {
  const { alarms } = useServices().reminders;
  const openedAt = useLastOpenedAt();
  const [access, setAccess] = useState<AlarmAccess>();
  const [checks, setChecks] = useState(0);
  useEffect(() => {
    let isCurrent = true;
    void alarms.access().then((found) => {
      if (isCurrent) setAccess(found);
    });
    return () => {
      isCurrent = false;
    };
  }, [alarms, openedAt, checks]);
  const checkAgain = () => {
    setChecks((count) => count + 1);
  };
  return { access, checkAgain };
}
