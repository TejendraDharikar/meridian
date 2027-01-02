import { useQueryClient } from "@tanstack/react-query";
import { RefreshControl, ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { PrivacyLink } from "@/components/privacy-link";
import { OfflineNotice } from "@/components/offline-notice";
import { CategoryManager } from "@/features/categories/category-manager";
import { moneyKeys } from "@/features/money/use-money";
import { MoneyLockSetting } from "@/features/money-lock/money-lock-setting";
import { useMe } from "@/features/today/use-today";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { CurrencyForm } from "./currency-form";
import { DataExport } from "./data-export";
import { DeleteAccount } from "./delete-account";
import { EmailForm } from "./email-form";
import { NameForm } from "./name-form";
import { PasswordForm } from "./password-form";
import { SettingRow } from "./setting-row";

const LOAD_FAILED = "Could not load your settings. Pull down to try again.";
// Stands in for the password, which the server never sends.
const HIDDEN_PASSWORD = "••••••••••••";

/** Settings: the account, its currency, Money's lock, the categories, the data files, and deleting the account. */
export function SettingsScreen() {
  const colors = useColors();
  const me = useMe();
  const queryClient = useQueryClient();
  const refresh = () => {
    void me.refetch();
    void queryClient.invalidateQueries({ queryKey: moneyKeys.categories });
  };

  return (
    <SafeAreaView
      // Android itself makes room for the keyboard. Making room here too hides the box typed in.
      edges={["left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        // Without this, the first tap on a button only closes the keyboard.
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={me.isRefetching} onRefresh={refresh} />}
      >
        <OfflineNotice />
        {me.error ? <Notice message={requestErrorMessage(me.error, LOAD_FAILED)} /> : null}
        {me.data ? (
          <>
            <Card>
              <Heading size="card">Account</Heading>
              <SettingRow
                label="Name"
                value={me.data.displayName}
                renderForm={(props) => <NameForm displayName={me.data.displayName} {...props} />}
              />
              <SettingRow
                label="Email"
                value={me.data.email}
                renderForm={(props) => <EmailForm {...props} />}
              />
              <SettingRow
                label="Password"
                value={HIDDEN_PASSWORD}
                spokenValue="hidden"
                renderForm={(props) => <PasswordForm {...props} />}
              />
            </Card>
            <Card>
              <Heading size="card">Money</Heading>
              <SettingRow
                label="Currency"
                value={me.data.currency}
                renderForm={(props) => <CurrencyForm currency={me.data.currency} {...props} />}
              />
              <MoneyLockSetting />
            </Card>
            <Card>
              <Heading size="card">Categories</Heading>
              <CategoryManager />
            </Card>
            <Card>
              <Heading size="card">Your data</Heading>
              <DataExport />
            </Card>
            <Card>
              <Heading size="card">Delete account</Heading>
              <DeleteAccount />
            </Card>
            <PrivacyLink />
          </>
        ) : null}
        {me.data || me.error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
