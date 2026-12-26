import { HOME_PATH } from "@/features/auth/routes";
import { SAVED_DATA_KEY } from "@/lib/saved-data-key";

/** Part of the saved copy whenever someone is signed in on this device; signing out removes it. */
const SAVED_ACCOUNT_MARK = '"/v1/me"';

/**
 * Runs before the home page paints and sends signed-in people on to Today, so they never see it.
 * The page itself stays the same for everyone, so it is static and search engines can read it. An
 * expired session ends up at the log in page from there, as usual.
 */
export const SIGNED_IN_REDIRECT_SCRIPT = `try {
  if ((localStorage.getItem(${JSON.stringify(SAVED_DATA_KEY)}) || "").includes(${JSON.stringify(SAVED_ACCOUNT_MARK)}))
    location.replace(${JSON.stringify(HOME_PATH)});
} catch (e) {}`;
