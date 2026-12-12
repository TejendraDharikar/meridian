import { Button } from "@/components/button";
import { useLogout } from "./use-auth";

/** Ends the session here and on the server; the guard then shows the login screen. */
export function LogoutButton() {
  const logout = useLogout();
  return (
    <Button
      label="Log out"
      pendingLabel="Logging out…"
      variant="secondary"
      isPending={logout.isPending}
      onPress={() => {
        logout.mutate();
      }}
    />
  );
}
