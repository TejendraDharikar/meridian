import { BodyProfileService } from "../../src/services/body-profile.service.js";
import { InMemoryBodyProfileRepository } from "./fakes/in-memory-body-profile.repository.js";
import { pino } from "pino";
import { AccountService } from "../../src/services/account.service.js";
import { ActivityService } from "../../src/services/activity.service.js";
import { AuthService } from "../../src/services/auth.service.js";
import { BudgetService } from "../../src/services/budget.service.js";
import { RoutineService } from "../../src/services/routine.service.js";
import { RecurringTransactionService } from "../../src/services/recurring-transaction.service.js";
import { CategoryService } from "../../src/services/category.service.js";
import { CodeMailer } from "../../src/services/code-mailer.js";
import { MoneySummaryService } from "../../src/services/money-summary.service.js";
import { PlanService } from "../../src/services/plan.service.js";
import { ProjectService } from "../../src/services/project.service.js";
import { MetricService } from "../../src/services/metric.service.js";
import { ExerciseService } from "../../src/services/exercise.service.js";
import { WorkoutService } from "../../src/services/workout.service.js";
import { WorkoutTemplateService } from "../../src/services/workout-template.service.js";
import { GymTrendService } from "../../src/services/gym-trend.service.js";
import { InsightsService } from "../../src/services/insights.service.js";
import { ExportService } from "../../src/services/export.service.js";
import { PasswordResetService } from "../../src/services/password-reset.service.js";
import { RegistrationService } from "../../src/services/registration.service.js";
import { SessionService } from "../../src/services/session.service.js";
import { TokenService } from "../../src/services/token.service.js";
import { TransactionService } from "../../src/services/transaction.service.js";
import { UserService } from "../../src/services/user.service.js";
import { VerificationCodeService } from "../../src/services/verification-code.service.js";
import { FakeClock } from "./fakes/fake-clock.js";
import { FakePasswordHasher } from "./fakes/fake-password-hasher.js";
import { InMemoryActivityRepository } from "./fakes/in-memory-activity.repository.js";
import { InMemoryBudgetRepository } from "./fakes/in-memory-budget.repository.js";
import { InMemoryRoutineRepository } from "./fakes/in-memory-routine.repository.js";
import { InMemoryRecurringRepository } from "./fakes/in-memory-recurring.repository.js";
import { InMemoryCategoryRepository } from "./fakes/in-memory-category.repository.js";
import { InMemoryTransactionRepository } from "./fakes/in-memory-transaction.repository.js";
import { InMemoryPlanRepository } from "./fakes/in-memory-plan.repository.js";
import { InMemoryProjectRepository } from "./fakes/in-memory-project.repository.js";
import { InMemoryMetricRepository } from "./fakes/in-memory-metric.repository.js";
import { InMemoryExerciseRepository } from "./fakes/in-memory-exercise.repository.js";
import { InMemoryWorkoutRepository } from "./fakes/in-memory-workout.repository.js";
import { InMemoryWorkoutTemplateRepository } from "./fakes/in-memory-workout-template.repository.js";
import { InMemoryInsightsRepository } from "./fakes/in-memory-insights.repository.js";
import { InMemoryExportRepository } from "./fakes/in-memory-export.repository.js";
import { InMemoryRefreshTokenRepository } from "./fakes/in-memory-refresh-token.repository.js";
import { InMemoryUserRepository } from "./fakes/in-memory-user.repository.js";
import { InMemoryVerificationCodeRepository } from "./fakes/in-memory-verification-code.repository.js";
import { RecordingEmailSender } from "./fakes/recording-email-sender.js";

export const GRACE_MS = 10_000;
export const TEST_ACCESS_TOKEN_SECRET = "unit-test-access-secret-at-least-32-chars";

/** Every service wired to in-memory fakes and a controllable clock. */
export function createAuthFixture() {
  const clock = new FakeClock(new Date("2026-11-28T10:00:00Z"));
  const users = new InMemoryUserRepository();
  const refreshTokens = new InMemoryRefreshTokenRepository();
  const codeRepository = new InMemoryVerificationCodeRepository();
  const email = new RecordingEmailSender();
  const passwords = new FakePasswordHasher();
  const tokens = new TokenService(
    { accessTokenSecret: TEST_ACCESS_TOKEN_SECRET, accessTokenTtlSeconds: 900 },
    clock,
  );
  const sessions = new SessionService({
    refreshTokens,
    tokens,
    clock,
    config: { refreshTokenTtlDays: 30, refreshReuseGraceMs: GRACE_MS },
  });
  const codes = new VerificationCodeService({
    codes: codeRepository,
    clock,
    secret: "unit-test-code-secret-at-least-32-chars!",
  });
  const mailer = new CodeMailer(email, pino({ level: "silent" }));
  const categoryRepository = new InMemoryCategoryRepository();
  const categories = new CategoryService(categoryRepository);
  const transactionRepository = new InMemoryTransactionRepository(categoryRepository);
  const activityRepository = new InMemoryActivityRepository();
  const exerciseRepository = new InMemoryExerciseRepository();
  const workoutRepository = new InMemoryWorkoutRepository(exerciseRepository);
  const exercises = new ExerciseService(exerciseRepository, workoutRepository);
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

  const bodyProfiles = new InMemoryBodyProfileRepository();

  return {
    clock,
    users,
    refreshTokens,
    codeRepository,
    email,
    tokens,
    sessions,
    codes,
    registration,
    auth: new AuthService({ users, passwords, sessions }),
    passwordReset: new PasswordResetService({ users, passwords, codes, mailer, sessions, clock }),
    account: new AccountService({ users, passwords, codes, mailer, sessions }),
    user: new UserService(users),
    categoryRepository,
    categories,
    activities: new ActivityService({
      activities: activityRepository,
      categories: categoryRepository,
      clock,
    }),
    transactionRepository,
    routines: new RoutineService({
      routines: new InMemoryRoutineRepository(activityRepository),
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
      budgets: new InMemoryBudgetRepository(categoryRepository),
      categories: categoryRepository,
      transactions: transactionRepository,
      users,
    }),
    recurringTransactions: new RecurringTransactionService({
      rules: new InMemoryRecurringRepository(transactionRepository),
      categories: categoryRepository,
      users,
      clock,
    }),
    plans: new PlanService({ plans: new InMemoryPlanRepository(), users, clock }),
    projects: new ProjectService(new InMemoryProjectRepository()),
    metrics: new MetricService({ metrics: new InMemoryMetricRepository(), users, clock }),
    exercises,
    workouts: new WorkoutService({
      workouts: workoutRepository,
      exercises: exerciseRepository,
      users,
      clock,
    }),
    workoutTemplates: new WorkoutTemplateService(
      new InMemoryWorkoutTemplateRepository(),
      exerciseRepository,
    ),
    gymTrends: new GymTrendService({ workouts: workoutRepository, users, clock }),
    insights: new InsightsService({
      insights: new InMemoryInsightsRepository(),
      transactions: transactionRepository,
      workouts: workoutRepository,
      users,
      clock,
    }),
    bodyProfiles: new BodyProfileService({ profiles: bodyProfiles, users, clock }),
    exports: new ExportService({
      exports: new InMemoryExportRepository(),
      bodyProfiles,
      users,
      clock,
    }),
  };
}

export type AuthFixture = ReturnType<typeof createAuthFixture>;

/** Runs all three sign-up steps, returning the logged-in result. */
export async function createVerifiedUser(
  fixture: AuthFixture,
  { email = "asha@example.com", password = "a-long-enough-password" } = {},
) {
  await fixture.registration.register({ email, displayName: "Asha" });
  const ticket = await fixture.registration.verifyEmail(email, fixture.email.latestCodeFor(email));
  return fixture.registration.completeRegistration(ticket, password);
}
