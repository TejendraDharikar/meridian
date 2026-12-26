import { Stack } from "expo-router";
import { FlowTicketProvider } from "@/features/auth/flow-ticket";

/** The reset steps share one in-memory ticket, dropped when the flow is left. */
export default function ForgotPasswordLayout() {
  return (
    <FlowTicketProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </FlowTicketProvider>
  );
}
