/** The signed-out screens, as Expo Router paths under src/app. */
export const AUTH_ROUTES = {
  login: "/login",
  register: "/register",
  registerVerify: "/register/verify",
  registerPassword: "/register/password",
  forgotPassword: "/forgot-password",
  forgotPasswordVerify: "/forgot-password/verify",
  forgotPasswordNew: "/forgot-password/new-password",
} as const;
