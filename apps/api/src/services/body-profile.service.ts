import { ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import type {
  BodyProfileRecord,
  BodyProfileRepository,
} from "../repositories/body-profile.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { requireCalendarDate } from "./date-rules.js";
import { requireSessionUser } from "./session-user.js";

const BIRTH_DATE_PATH = "/body/birthDate";
/** Nobody alive was born before this, so an earlier date is a typing mistake. */
const EARLIEST_BIRTH_DATE: CalendarDate = "1900-01-01";

const EMPTY_PROFILE: BodyProfileRecord = {
  heightMillimeters: null,
  birthDate: null,
  sex: null,
  activityLevel: null,
  goalWeightGrams: null,
};

export interface BodyProfileServiceDependencies {
  profiles: BodyProfileRepository;
  users: UserRepository;
  clock: Clock;
}

export class BodyProfileService {
  constructor(private readonly deps: BodyProfileServiceDependencies) {}

  async get(userId: string): Promise<BodyProfileRecord> {
    return (await this.deps.profiles.find(userId)) ?? EMPTY_PROFILE;
  }

  async save(userId: string, profile: BodyProfileRecord): Promise<BodyProfileRecord> {
    const user = await requireSessionUser(this.deps.users, userId);
    if (profile.birthDate !== null) {
      assertBirthDate(profile.birthDate, todayInTimeZone(user.timeZone, this.deps.clock.now()));
    }
    await this.deps.profiles.save(userId, profile);
    return profile;
  }
}

function assertBirthDate(value: string, today: CalendarDate): void {
  const date = requireCalendarDate(value, BIRTH_DATE_PATH);
  if (date >= EARLIEST_BIRTH_DATE && date <= today) return;
  throw new ValidationError("Not a possible birth date", [
    { path: BIRTH_DATE_PATH, message: "Enter a birth date between 1900 and today" },
  ]);
}
