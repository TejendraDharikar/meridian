import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import type { Logger } from "pino";
import { createAccountController } from "./controllers/account.controller.js";
import { createActivityController } from "./controllers/activity.controller.js";
import { createAuthController } from "./controllers/auth.controller.js";
import { createBudgetController } from "./controllers/budget.controller.js";
import { createRoutineController } from "./controllers/routine.controller.js";
import { createRecurringTransactionController } from "./controllers/recurring-transaction.controller.js";
import { createCategoryController } from "./controllers/category.controller.js";
import { createMoneySummaryController } from "./controllers/money-summary.controller.js";
import { createTransactionController } from "./controllers/transaction.controller.js";
import { createPlanController } from "./controllers/plan.controller.js";
import { createProjectController } from "./controllers/project.controller.js";
import { createMetricController } from "./controllers/metric.controller.js";
import { createExerciseController } from "./controllers/exercise.controller.js";
import { createWorkoutController } from "./controllers/workout.controller.js";
import { createWorkoutTemplateController } from "./controllers/workout-template.controller.js";
import { createInsightsController } from "./controllers/insights.controller.js";
import { createExportController } from "./controllers/export.controller.js";
import { createHealthController } from "./controllers/health.controller.js";
import { createUserController } from "./controllers/user.controller.js";
import type { SessionCookieConfig } from "./http/session-cookies.js";
import { createContractValidator } from "./middleware/contract-validator.js";
import { createOriginGuard } from "./middleware/origin-guard.js";
import { errorHandler, notFoundHandler } from "./middleware/problem-details.js";
import {
  createAccountRateLimiter,
  createRateLimiter,
  RATE_LIMIT_POLICY,
  type RateLimitConfig,
} from "./middleware/rate-limit.js";
import { createRequestLogger } from "./middleware/request-logger.js";
import { createRequireAuth } from "./middleware/require-auth.js";
import { createAccountRouter } from "./routes/account.routes.js";
import { createActivityRouter } from "./routes/activity.routes.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createBudgetRouter } from "./routes/budget.routes.js";
import { createRoutineRouter } from "./routes/routine.routes.js";
import { createRecurringTransactionRouter } from "./routes/recurring-transaction.routes.js";
import { createCategoryRouter } from "./routes/category.routes.js";
import { createMoneyRouter } from "./routes/money.routes.js";
import { createPlanRouter } from "./routes/plan.routes.js";
import { createProjectRouter } from "./routes/project.routes.js";
import { createMetricRouter } from "./routes/metric.routes.js";
import { createGymRouter } from "./routes/gym.routes.js";
import { createInsightsRouter } from "./routes/insights.routes.js";
import { createExportRouter } from "./routes/export.routes.js";
import { createHealthRouter } from "./routes/health.routes.js";
import { createBodyProfileController } from "./controllers/body-profile.controller.js";
import { createBodyProfileRouter } from "./routes/body-profile.routes.js";
import { createUserRouter } from "./routes/user.routes.js";
import type { AccountService } from "./services/account.service.js";
import type { ActivityService } from "./services/activity.service.js";
import type { AuthService } from "./services/auth.service.js";
import type { BudgetService } from "./services/budget.service.js";
import type { RoutineService } from "./services/routine.service.js";
import type { RecurringTransactionService } from "./services/recurring-transaction.service.js";
import type { CategoryService } from "./services/category.service.js";
import type { MoneySummaryService } from "./services/money-summary.service.js";
import type { TransactionService } from "./services/transaction.service.js";
import type { PlanService } from "./services/plan.service.js";
import type { ProjectService } from "./services/project.service.js";
import type { MetricService } from "./services/metric.service.js";
import type { ExerciseService } from "./services/exercise.service.js";
import type { WorkoutService } from "./services/workout.service.js";
import type { WorkoutTemplateService } from "./services/workout-template.service.js";
import type { GymTrendService } from "./services/gym-trend.service.js";
import type { BodyProfileService } from "./services/body-profile.service.js";
import type { InsightsService } from "./services/insights.service.js";
import type { ExportService } from "./services/export.service.js";
import type { HealthService } from "./services/health.service.js";
import type { PasswordResetService } from "./services/password-reset.service.js";
import type { RegistrationService } from "./services/registration.service.js";
import type { SessionService } from "./services/session.service.js";
import type { TokenService } from "./services/token.service.js";
import type { UserService } from "./services/user.service.js";

const JSON_BODY_LIMIT = "100kb";

export interface AppServices {
  health: HealthService;
  account: AccountService;
  auth: AuthService;
  registration: RegistrationService;
  passwordReset: PasswordResetService;
  sessions: SessionService;
  user: UserService;
  tokens: TokenService;
  categories: CategoryService;
  activities: ActivityService;
  routines: RoutineService;
  transactions: TransactionService;
  moneySummary: MoneySummaryService;
  budgets: BudgetService;
  recurringTransactions: RecurringTransactionService;
  plans: PlanService;
  projects: ProjectService;
  metrics: MetricService;
  exercises: ExerciseService;
  workouts: WorkoutService;
  workoutTemplates: WorkoutTemplateService;
  gymTrends: GymTrendService;
  bodyProfiles: BodyProfileService;
  insights: InsightsService;
  exports: ExportService;
}

export interface AppDependencies {
  logger: Logger;
  corsAllowedOrigins: readonly string[];
  validateResponses: boolean;
  /** Express `trust proxy` value, so rate limits see the real client IP behind the web proxy. */
  trustProxy: string;
  cookies: SessionCookieConfig;
  services: AppServices;
  rateLimits: { credentials: RateLimitConfig; account: RateLimitConfig; refresh: RateLimitConfig };
  /** When set, /v1 only accepts requests forwarded by the web app (see origin-guard.ts). */
  originSecret?: string | undefined;
}

/** Builds the Express app without listening, so tests can drive it with Supertest. */
export function createApp(dependencies: AppDependencies): Express {
  const { logger, corsAllowedOrigins, validateResponses, cookies, services, rateLimits } =
    dependencies;
  const app = express();
  app.set("trust proxy", dependencies.trustProxy);

  app.use(createRequestLogger(logger));
  app.use(helmet());
  // credentials: true because auth uses httpOnly cookies sent from the web origin.
  app.use(cors({ origin: [...corsAllowedOrigins], credentials: true }));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());
  // Before contract validation, so outsiders are turned away without the API doing any work.
  // Health checks live outside /v1 and stay open for the host's probes.
  app.use("/v1", createOriginGuard(dependencies.originSecret));
  app.use(createContractValidator({ validateResponses }));

  // Public routes.
  app.use(createHealthRouter(createHealthController(services.health)));
  // Sign-in and account changes share both limiters, so both draw from the same attempts: one
  // count per IP and one per account (ADR 0026).
  const credentialsLimiters = [
    createRateLimiter(rateLimits.credentials, RATE_LIMIT_POLICY.credentials),
    createAccountRateLimiter(rateLimits.account),
  ];
  app.use(
    createAuthRouter(createAuthController(services, cookies), {
      credentials: credentialsLimiters,
      refresh: createRateLimiter(rateLimits.refresh, RATE_LIMIT_POLICY.refresh),
    }),
  );

  // Everything else under /v1 needs a logged-in user.
  app.use("/v1", createRequireAuth(services.tokens));
  app.use(createUserRouter(createUserController(services.user)));
  app.use(
    createAccountRouter(createAccountController(services.account, cookies), credentialsLimiters),
  );
  app.use(createCategoryRouter(createCategoryController(services.categories)));
  app.use(createActivityRouter(createActivityController(services.activities)));
  app.use(createRoutineRouter(createRoutineController(services.routines)));
  app.use(
    createMoneyRouter(
      createTransactionController(services.transactions),
      createMoneySummaryController(services.moneySummary),
    ),
  );
  app.use(createBudgetRouter(createBudgetController(services.budgets)));
  app.use(
    createRecurringTransactionRouter(
      createRecurringTransactionController(services.recurringTransactions),
    ),
  );

  app.use(createPlanRouter(createPlanController(services.plans)));
  app.use(createProjectRouter(createProjectController(services.projects)));
  app.use(createMetricRouter(createMetricController(services.metrics)));
  app.use(
    createGymRouter({
      exercises: createExerciseController(services.exercises),
      workouts: createWorkoutController(services.workouts, services.gymTrends),
      templates: createWorkoutTemplateController(services.workoutTemplates),
    }),
  );
  app.use(createBodyProfileRouter(createBodyProfileController(services.bodyProfiles)));
  app.use(createInsightsRouter(createInsightsController(services.insights)));
  app.use(createExportRouter(createExportController(services.exports)));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
