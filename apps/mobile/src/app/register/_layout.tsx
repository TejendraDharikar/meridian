import { Stack } from "expo-router";
import { FlowTicketProvider } from "@/features/auth/flow-ticket";

/** The sign-up steps share one in-memory ticket, dropped when the flow is left. */
export default function RegisterLayout() {
  return (
    <FlowTicketProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </FlowTicketProvider>
  );
}
