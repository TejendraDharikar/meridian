import type { ReactElement } from "react";
import { Text } from "react-native";
import { renderRouter } from "expo-router/testing-library";
import { AppStack } from "@/components/app-stack";
import ForgotPasswordLayout from "@/app/forgot-password/_layout";
import ForgotPasswordRoute from "@/app/forgot-password/index";
import ResetPasswordRoute from "@/app/forgot-password/new-password";
import ResetVerifyRoute from "@/app/forgot-password/verify";
import LoginRoute from "@/app/login";
import SignedInLayout from "@/app/(app)/_layout";
import MoreLayout, { unstable_settings as moreSettings } from "@/app/(app)/more/_layout";
import MoreRoute from "@/app/(app)/more/index";
import InsightsRoute from "@/app/(app)/more/insights";
import PlansRoute from "@/app/(app)/more/plans";
import ProjectsRoute from "@/app/(app)/more/projects";
import SettingsRoute from "@/app/(app)/more/settings";
import RegisterLayout from "@/app/register/_layout";
import RegisterRoute from "@/app/register/index";
import RegisterPasswordRoute from "@/app/register/password";
import RegisterVerifyRoute from "@/app/register/verify";
import { createTestApp } from "./render";

type TestAppOptions = Parameters<typeof createTestApp>[0];

/** Stands in for Today, so the flow tests need not answer its requests. */
function TodayStub() {
  return <Text>Today stub</Text>;
}

function MoneyStub() {
  return <Text>Money stub</Text>;
}

function GymStub() {
  return <Text>Gym stub</Text>;
}

function MetricsStub() {
  return <Text>Metrics stub</Text>;
}

/**
 * Renders the app's signed-out routes and the session guard at `initialUrl`, with fake services.
 * Today is a stub, unless a test brings its own: reaching it means the guard saw the new session.
 */
export async function renderAuthRoutes(
  initialUrl: string,
  options: TestAppOptions,
  Today: () => ReactElement = TodayStub,
) {
  const { Providers, ...app } = await createTestApp(options);
  function RootLayout() {
    return (
      <Providers>
        <AppStack />
      </Providers>
    );
  }
  const router = await renderRouter(
    {
      _layout: RootLayout,
      "(app)/_layout": SignedInLayout,
      "(app)/index": Today,
      "(app)/gym": GymStub,
      "(app)/money": MoneyStub,
      "(app)/metrics": MetricsStub,
      "(app)/more/_layout": { default: MoreLayout, unstable_settings: moreSettings },
      "(app)/more/index": MoreRoute,
      "(app)/more/insights": InsightsRoute,
      "(app)/more/plans": PlansRoute,
      "(app)/more/projects": ProjectsRoute,
      "(app)/more/settings": SettingsRoute,
      login: LoginRoute,
      "register/_layout": RegisterLayout,
      "register/index": RegisterRoute,
      "register/verify": RegisterVerifyRoute,
      "register/password": RegisterPasswordRoute,
      "forgot-password/_layout": ForgotPasswordLayout,
      "forgot-password/index": ForgotPasswordRoute,
      "forgot-password/verify": ResetVerifyRoute,
      "forgot-password/new-password": ResetPasswordRoute,
    },
    { initialUrl },
  );
  return { ...app, router };
}
