"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useLogout } from "../api/use-auth-mutations";
import { LOGIN_PATH } from "../routes";

/** Ends the session and goes to login, even if the API call fails (the cookies are gone either way). */
export function LogoutButton({ className }: Readonly<{ className?: string }>) {
  const router = useRouter();
  const logout = useLogout();

  return (
    <Button
      variant="danger"
      className={className}
      onClick={() => {
        logout.mutate(
          {},
          {
            onSettled: () => {
              router.replace(LOGIN_PATH);
            },
          },
        );
      }}
      isPending={logout.isPending}
      pendingLabel="Logging out…"
    >
      Log out
    </Button>
  );
}
