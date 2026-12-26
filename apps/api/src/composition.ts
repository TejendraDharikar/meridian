import type { Logger } from "pino";
import type { AppServices } from "./app.js";
import type { PrismaClient } from "./db/prisma-client.js";
import type { EmailSender } from "./email/email-sender.js";
import type { Clock } from "./lib/clock.js";
import type { PasswordHasher } from "./lib/password-hasher.js";
import { AccountService } from "./services/account.service.js";
import { PrismaBudgetRepository } from "./repositories/budget.repository.js";
import { PrismaRoutineRepository } from "./repositories/routine.repository.js";
import { PrismaRecurringRepository } from "./repositories/recurring-transaction.repository.js";
import { PrismaActivityRepository } from "./repositories/activity.repository.js";
import { PrismaCategoryRepository } from "./repositories/category.repository.js";
import { PrismaHealthRepository } from "./repositories/health.repository.js";
import { PrismaTransactionRepository } from "./repositories/transaction.repository.js";
import { PrismaPlanRepository } from "./repositories/plan.repository.js";
import { PrismaProjectRepository } from "./repositories/project.repository.js";
import { PrismaMetricRepository } from "./repositories/metric.repository.js";
import { PrismaExerciseRepository } from "./repositories/exercise.repository.js";
import { PrismaWorkoutRepository } from "./repositories/workout.repository.js";
import { PrismaWorkoutTemplateRepository } from "./repositories/workout-template.repository.js";
import { PrismaBodyProfileRepository } from "./repositories/body-profile.repository.js";
import { PrismaInsightsRepository } from "./repositories/insights.repository.js";
import { PrismaExportRepository } from "./repositories/export.repository.js";
import { PrismaRefreshTokenRepository } from "./repositories/refresh-token.repository.js";
import { PrismaUserRepository } from "./repositories/user.repository.js";
import { PrismaVerificationCodeRepository } from "./repositories/verification-code.repository.js";
import { ActivityService } from "./services/activity.service.js";
import { AuthService } from "./services/auth.service.js";
import { BudgetService } from "./services/budget.service.js";
import { RoutineService } from "./services/routine.service.js";
import { RecurringTransactionService } from "./services/recurring-transaction.service.js";
import { CategoryService } from "./services/category.service.js";
import { CodeMailer } from "./services/code-mailer.js";
import { HealthService } from "./services/health.service.js";
import { MoneySummaryService } from "./services/money-summary.service.js";
import { PlanService } from "./services/plan.service.js";
import { ProjectService } from "./services/project.service.js";
import { MetricService } from "./services/metric.service.js";
import { ExerciseService } from "./services/exercise.service.js";
import { WorkoutService } from "./services/workout.service.js";
import { WorkoutTemplateService } from "./services/workout-template.service.js";
import { GymTrendService } from "./services/gym-trend.service.js";
import { BodyProfileService } from "./services/body-profile.service.js";
import { InsightsService } from "./services/insights.service.js";
import { ExportService } from "./services/export.service.js";
import { PasswordResetService } from "./services/password-reset.service.js";
import { RegistrationService } from "./services/registration.service.js";
import { SessionService } from "./services/session.service.js";
import { TokenService } from "./services/token.service.js";
import { TransactionService } from "./services/transaction.service.js";
import { UserService } from "./services/user.service.js";
import { VerificationCodeService } from "./services/verification-code.service.js";

// Two tabs refreshing at once is normal; only reuse later than this counts as token theft.
export const REFRESH_REUSE_GRACE_MS = 10_000;

export interface ServiceConfig {
  accessTokenSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  codeHashSecret: string;
  /** Public logo URL for emails; without it the logo is embedded (SMTP only). */
  emailLogoUrl?: string | undefined;
}

export interface ServiceDependencies {
  prisma: PrismaClient;
  emailSender: EmailSender;
  passwords: PasswordHasher;
  clock: Clock;
  logger: Logger;
  config: ServiceConfig;
}

/**
 * Wires concrete repositories into services. Shared by the server and the integration tests,
 * so both run exactly the same object graph; tests swap only the clock, mailer and hasher.
 */
export function createServices(deps: ServiceDependencies): AppServices {
  const { prisma, clock, passwords, config } = deps;
  const users = new PrismaUserRepository(prisma);
  const tokens = new TokenService(
    {
      accessTokenSecret: config.accessTokenSecret,
      accessTokenTtlSeconds: config.accessTokenTtlSeconds,
    },
    clock,
  );
  const sessions = new SessionService({
    refreshTokens: new PrismaRefreshTokenRepository(prisma),
    tokens,
    clock,
    config: {
      refreshTokenTtlDays: config.refreshTokenTtlDays,
      refreshReuseGraceMs: REFRESH_REUSE_GRACE_MS,
    },
  });
  const codes = new VerificationCodeService({
    codes: new PrismaVerificationCodeRepository(prisma),
    clock,
    secret: config.codeHashSecret,
  });
  const mailer = new CodeMailer(deps.emailSender, deps.logger, { logoUrl: config.emailLogoUrl });
  const categoryRepository = new PrismaCategoryRepository(prisma);
  const categories = new CategoryService(categoryRepository);
  const transactionRepository = new PrismaTransactionRepository(prisma);
  const exerciseRepository = new PrismaExerciseRepository(prisma);
  const workoutRepository = new PrismaWorkoutRepository(prisma);
  const exercises = new ExerciseService(exerciseRepository, workoutRepository);
  const bodyProfileRepository = new PrismaBodyProfileRepository(prisma);
  const registration = new RegistrationService({
    users,
    passwords,
    codes,
    mailer,
    sessions,
    categories,
    exercises,
    clock,
  });

  return {
    health: new HealthService(new PrismaHealthRepository(prisma)),
    user: new UserService(users),
    categories,
    activities: new ActivityService({
      activities: new PrismaActivityRepository(prisma),
      categories: categoryRepository,
      clock,
    }),
    routines: new RoutineService({
      routines: new PrismaRoutineRepository(prisma),
      categories: categoryRepository,
      users,
      clock,
    }),
    transactions: new TransactionService({
      transactions: transactionRepository,
      categories: categoryRepository,
      users,
      clock,
    }),
    moneySummary: new MoneySummaryService(transactionRepository, users),
    budgets: new BudgetService({
      budgets: new PrismaBudgetRepository(prisma),
      categories: categoryRepository,
      transactions: transactionRepository,
      users,
    }),
    recurringTransactions: new RecurringTransactionService({
      rules: new PrismaRecurringRepository(prisma),
      categories: categoryRepository,
      users,
      clock,
    }),
    plans: new PlanService({ plans: new PrismaPlanRepository(prisma), users, clock }),
    projects: new ProjectService(new PrismaProjectRepository(prisma)),
    metrics: new MetricService({ metrics: new PrismaMetricRepository(prisma), users, clock }),
    exercises,
    workouts: new WorkoutService({
      workouts: workoutRepository,
      exercises: exerciseRepository,
      users,
      clock,
    }),
    workoutTemplates: new WorkoutTemplateService(
      new PrismaWorkoutTemplateRepository(prisma),
      exerciseRepository,
    ),
    gymTrends: new GymTrendService({ workouts: workoutRepository, users, clock }),
    bodyProfiles: new BodyProfileService({ profiles: bodyProfileRepository, users, clock }),
    insights: new InsightsService({
      insights: new PrismaInsightsRepository(prisma),
      transactions: transactionRepository,
      workouts: workoutRepository,
      users,
      clock,
    }),
    exports: new ExportService({
      exports: new PrismaExportRepository(prisma),
      bodyProfiles: bodyProfileRepository,
      users,
      clock,
    }),
    tokens,
    sessions,
    registration,
    auth: new AuthService({ users, passwords, sessions }),
    passwordReset: new PasswordResetService({ users, passwords, codes, mailer, sessions, clock }),
    account: new AccountService({ users, passwords, codes, mailer, sessions }),
  };
}
