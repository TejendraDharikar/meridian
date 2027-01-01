import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { ChoiceGroup } from "@/components/choice-group";
import { Notice } from "@/components/notice";
import { NoScreenLockNotice } from "@/features/money-lock/no-screen-lock-notice";
import { useIsMoneyLocked, useMoneyLockActions } from "@/features/money-lock/use-money-lock";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { EXPORT_DATASETS, type ExportDataset } from "./export-datasets";
import { type ExportTarget, useExport } from "./use-export";

const EXPORT_FAILED = "Could not prepare that file. Please try again.";

/** One kind of data at a time as a CSV file, kept on the phone or sent to another app. */
export function DataExport() {
  const colors = useColors();
  const exportData = useExport();
  const [dataset, setDataset] = useState<ExportDataset>("activities");
  const isMoneyLocked = useIsMoneyLocked();
  const { unlock, hasNoScreenLock } = useMoneyLockActions();
  const start = async (target: ExportTarget) => {
    const needsUnlock = dataset === "transactions" && isMoneyLocked;
    if (needsUnlock && !(await unlock())) return;
    exportData.mutate({ dataset, target });
  };
  const isPendingFor = (target: ExportTarget) =>
    exportData.isPending && exportData.variables.target === target;

  return (
    <>
      <Text style={{ color: colors.inkMuted }}>
        Your data as CSV files, which open in any spreadsheet app. Money is in normal units next to
        its currency.
      </Text>
      {exportData.isError ? (
        <Notice message={requestErrorMessage(exportData.error, EXPORT_FAILED)} />
      ) : null}
      {hasNoScreenLock ? <NoScreenLockNotice /> : null}
      <ChoiceGroup
        label="What to download"
        choices={EXPORT_DATASETS}
        value={dataset}
        onChange={setDataset}
      />
      <Button
        label="Save to this phone"
        pendingLabel="Preparing…"
        isPending={isPendingFor("save")}
        isDisabled={exportData.isPending}
        onPress={() => void start("save")}
      />
      <Button
        label="Share"
        pendingLabel="Preparing…"
        variant="secondary"
        isPending={isPendingFor("share")}
        isDisabled={exportData.isPending}
        onPress={() => void start("share")}
      />
      {exportData.data ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.accent, fontWeight: "600" }}>
          Saved {exportData.data}.
        </Text>
      ) : null}
    </>
  );
}
