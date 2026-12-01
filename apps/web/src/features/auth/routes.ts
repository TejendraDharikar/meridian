/** Where logged-in users land. */
export const HOME_PATH = "/today";
export const LOGIN_PATH = "/login";

// Sign-up: name and email, then the emailed code, then a password.
export const REGISTER_PATH = "/register";
export const REGISTER_VERIFY_PATH = "/register/verify";
export const REGISTER_PASSWORD_PATH = "/register/password";

// Forgot password: email, then the emailed code, then a new password.
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const FORGOT_PASSWORD_VERIFY_PATH = "/forgot-password/verify";
export const FORGOT_PASSWORD_NEW_PATH = "/forgot-password/new-password";

/** A page URL that carries the email, so the next form can prefill it. */
export function withEmail(path: string, email: string): string {
  return `${path}?${new URLSearchParams({ email }).toString()}`;
}
